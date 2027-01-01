# frozen_string_literal: true

require "open3"

# Sets `last_modified_at` on every book, author page, reading path, /books/ and /paths/,
# so jekyll-sitemap writes a true <lastmod> for them. Without it, books and paths
# get the build time (Jekyll's default `date`) and the index pages get nothing.
#
# The date is the newest commit to any file that shapes the page's own content or
# search metadata: its source file, its layout, the SEO includes, and the books or
# paths it shows. The nav, footer, styles, covers, "More books" and
# "Other reading paths" links don't count.
# A `last_modified_at` in front matter wins.
#
# Books also get the two dates /feed.xml shows, from their own source file only, so
# a template or path edit doesn't bring old books back as new in feed readers:
# `added_at` (its first commit) and `updated_at` (its newest).
#
# `--first-parent` dates a change by the merge that brought it to master (and so
# deployed it), not by the earlier commit on its branch.
class LastModified < Jekyll::Generator
  SEO = %w(_includes/seo-meta.html _includes/structured-data.html _includes/book-jsonld.html
           _includes/author-person.html).freeze
  INDEXES = %w(books/index.html paths/index.html).freeze

  def generate(site)
    @site = site
    @dates = {}
    return unless full_history?

    books = site.collections["books"].docs
    paths = site.collections["paths"].docs
    slugs = paths.to_h { |path| [path, Array(path.data["books"]).map { |item| item["slug"] }] }

    books.each do |book|
      slug = book.data["slug"]
      stamp(book, "_layouts/book.html", *files(paths.select { |path| slugs[path].include?(slug) }))
      book.data["added_at"] ||= added(book.relative_path)
      book.data["updated_at"] ||= date(book.relative_path)
    end
    paths.each do |path|
      stamp(path, "_layouts/path.html", *files(books.select { |book| slugs[path].include?(book.data["slug"]) }))
    end
    site.pages.each do |page|
      stamp(page, *files(books + paths)) if INDEXES.include?(page.relative_path)
      # Made by authors.rb, so the page has no source file of its own.
      if (author = page.data["author_page"])
        page.data["last_modified_at"] ||= newest("_plugins/authors.rb", "_layouts/author.html", *files(author["books"]))
      end
    end
  end

  private

  def files(docs)
    docs.map(&:relative_path)
  end

  def stamp(item, *sources)
    item.data["last_modified_at"] ||= newest(item.relative_path, *sources)
  end

  def newest(*sources)
    [*SEO, *sources].map { |file| date(file) }.max
  end

  # A file that is not committed yet (local work on a new book) uses its mtime.
  def date(file)
    @dates[file] ||= begin
      out = git("log", "-1", "--first-parent", "--format=%ct", "--", file).to_s.strip
      out.empty? ? File.mtime(@site.in_source_dir(file)) : Time.at(out.to_i)
    end
  end

  def added(file)
    first = git("log", "--first-parent", "--format=%ct", "--", file).to_s.lines.last
    first ? Time.at(first.to_i) : date(file)
  end

  # In a shallow clone every file seems to date from the oldest fetched commit, so
  # fetch the rest, or leave the dates unset (`npm run validate:paths` then fails).
  def full_history?
    shallow = git("rev-parse", "--is-shallow-repository")&.strip
    return true if shallow == "false"
    return true if shallow == "true" && git("fetch", "--unshallow", "--quiet")

    Jekyll.logger.warn "Last modified:", "no full git history, so sitemap <lastmod> dates are not set from git"
    false
  end

  # Output of a git command, or nil when it fails or git is not installed.
  def git(*args)
    out, status = Open3.capture2("git", "-C", @site.source, *args)
    out if status.success?
  rescue Errno::ENOENT
    nil
  end
end
