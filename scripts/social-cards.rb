#!/usr/bin/env ruby
# frozen_string_literal: true

# Draws the social preview images (og:image) of the reading paths, /paths/ and /books/:
# the page's title over book covers, 1200x630, in img/social/.
#
#   npm run social-cards              redraw the cards whose title or covers changed
#   npm run validate:social-cards     fail when a card is out of date (draws nothing)
#
# A card's file name ends in a digest of everything drawn on it, so a changed card gets a
# new name (browsers and social sites cache images by address). The script writes that name
# to `image.path` in the page's front matter and deletes the old file.
# Drawing needs rsvg-convert, ImageMagick 7 (`magick`) and the Liberation Sans font.

require "base64"
require "cgi"
require "date"
require "digest"
require "fileutils"
require "open3"
require "yaml"

Dir.chdir(File.expand_path("..", __dir__))

WIDTH = 1200
HEIGHT = 630
MARGIN = 60
GAP = 24
COVERS_TOP = 140
COVERS_BOTTOM = 556
FOLDER = "img/social"
MAX_BYTES = 300_000

Card = Struct.new(:name, :source, :title, :rows) do
  # The whole drawing, with each cover as a {{file}} placeholder in `href`.
  def svg(&href)
    @layout ||= layout
    @layout.gsub(/\{\{(.+?)\}\}/) { href.call($1) }
  end

  def path = "/#{FOLDER}/#{name}-#{digest}.jpg"

  private

  def digest = Digest::SHA256.hexdigest(svg { |file| Digest::SHA256.file(file).hexdigest })[0, 8]

  def layout
    room = WIDTH - 2 * MARGIN
    # Every row is as wide as the title's room, unless the rows would then be too tall.
    heights = rows.map { |row| (room - GAP * (row.size - 1)) / row.sum { |book| ratio(book) } }
    space = COVERS_BOTTOM - COVERS_TOP - GAP * (rows.size - 1)
    scale = [1.0, space / heights.sum].min
    heights.map! { |height| height * scale }
    y = COVERS_TOP + (space - heights.sum) / 2

    covers = rows.zip(heights).flat_map do |row, height|
      x = (WIDTH - row.sum { |book| ratio(book) * height } - GAP * (row.size - 1)) / 2
      tags = row.map do |book|
        width = ratio(book) * height
        box = format('x="%.1f" y="%.1f" width="%.1f" height="%.1f"', x, y, width, height)
        x += width + GAP
        %(<image #{box} preserveAspectRatio="none" href="{{img/#{book["image"]}}}"/><rect #{box} fill="none" stroke="#d1d5db"/>)
      end
      y += height + GAP
      tags
    end

    <<~SVG
      <svg xmlns="http://www.w3.org/2000/svg" width="#{WIDTH}" height="#{HEIGHT}" font-family="Liberation Sans" font-weight="bold" text-anchor="middle">
      <rect width="100%" height="100%" fill="#f9fafb"/>
      <rect width="100%" height="16" fill="#4f46e5"/>
      <text x="#{WIDTH / 2}" y="102" font-size="#{[64, (room / (title.size * 0.56)).floor].min}" fill="#111827">#{CGI.escapeHTML(title)}</text>
      #{covers.join("\n")}
      <text x="#{WIDTH / 2}" y="604" font-size="30" fill="#4f46e5">youmustreadthis.com</text>
      </svg>
    SVG
  end

  def ratio(book) = book["image_width"].fdiv(book["image_height"])
end

def front_matter(file)
  YAML.safe_load(File.read(file)[/\A---\n(.*?)^---$/m, 1], permitted_classes: [Date, Time])
end

def cards
  paths = Dir["_paths/*.md"].to_h { |file| [file, front_matter(file)] }.sort_by { |_, path| path["order"] }
  books = Hash.new { |known, slug| known[slug] = front_matter("_books/#{slug}.md") }
  slugs = paths.map { |_, path| path["books"].map { |item| item["slug"] } }
  card = lambda do |name, file, rows|
    Card.new(name, file, front_matter(file)["title"], rows.map { |row| row.map { |slug| books[slug] } })
  end

  [
    # /books/: the first 14 books in the site's order. /paths/: the first book of each path.
    card.call("library", "books/index.html", slugs.flatten.uniq.first(14).each_slice(7)),
    card.call("reading-paths", "paths/index.html", [slugs.map(&:first).uniq]),
    *paths.zip(slugs).map { |(file, _), list| card.call(File.basename(file, ".md"), file, [list.first(4)]) }
  ]
end

def run(*command, input: "")
  out, status = Open3.capture2(*command, stdin_data: input, binmode: true)
  status.success? ? out : abort("#{command.first} failed")
end

def draw(card)
  # Some covers are WebP with a .jpg name, so each goes through ImageMagick first.
  svg = card.svg { |file| "data:image/png;base64,#{Base64.strict_encode64(run("magick", file, "png:-"))}" }
  png = run("rsvg-convert", "--unlimited", input: svg)
  jpg = run("magick", "png:-", "-strip", "-interlace", "JPEG", "-quality", "86", "jpg:-", input: png)
  abort "#{card.path} is #{jpg.bytesize} bytes, over #{MAX_BYTES}" if jpg.bytesize > MAX_BYTES
  File.binwrite(card.path.delete_prefix("/"), jpg)
end

check = ARGV.include?("--check")
all = cards
problems = all.filter_map do |card|
  current = front_matter(card.source).dig("image", "path")
  if check
    next if current == card.path && File.exist?(card.path.delete_prefix("/"))

    next "#{card.source}: image.path is #{current.inspect}, expected #{card.path}"
  end
  unless current
    next "#{card.source}: add this to the front matter, then run again:\n" \
         "image:\n  path: #{card.path}\n  width: #{WIDTH}\n  height: #{HEIGHT}\n  alt: \"...\""
  end

  FileUtils.mkdir_p(FOLDER)
  unless File.exist?(card.path.delete_prefix("/"))
    draw(card)
    puts "drew #{card.path}"
  end
  File.write(card.source, File.read(card.source).sub(/^  path: .*$/, "  path: #{card.path}")) if current != card.path
  nil
end

unused = Dir["#{FOLDER}/*"] - all.map { |card| card.path.delete_prefix("/") }
if check
  problems.concat(unused.map { |file| "#{file}: not used by any page" })
elsif problems.empty?
  FileUtils.rm_f(unused)
end

abort "FAIL #{problems.join("\n     ")}#{"\n     Run: npm run social-cards" if check}" unless problems.empty?
puts "ok   #{all.size} social cards are up to date"
