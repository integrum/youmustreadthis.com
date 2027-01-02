# frozen_string_literal: true

# Author pages: one /authors/<slug>/ page (_layouts/author.html) for every distinct
# author in the books collection, made from the books' `author` bylines alone.
#
# This is the only place a byline is split into people (at commas, "and", "with"
# and "&"). It sets:
#   book.authors         [{ name, slug, url }] in byline order, `name` as the byline has it
#   book.byline          the byline in parts, [{ text, url }]; the separators have no url
#   site.data.authors    every author by last name: { name, other_names, slug, url, books }
#
# `author_aliases` in _config.yml maps another form of a person's name to the one
# their page uses, so one person gets one page.
class Authors < Jekyll::Generator
  # Before last_modified.rb, which dates these pages, and jekyll-sitemap.
  priority :high

  SEPARATOR = /(\s*,\s*(?:and\s+|with\s+|&\s*)?|\s+(?:and|with|&)\s+)/
  DESCRIPTION_MAX = 155

  def generate(site)
    @aliases = site.config["author_aliases"] || {}
    authors = {}
    site.collections["books"].docs.each do |book|
      credit(book).each do |credited|
        author = authors[credited["slug"]] ||= {
          "name" => canonical(credited["name"]), "other_names" => [],
          "slug" => credited["slug"], "url" => credited["url"], "books" => []
        }
        author["other_names"] |= [credited["name"]] - [author["name"]]
        author["books"] |= [book]
      end
    end

    sorted = authors.values.sort_by { |author| [author["slug"].split("-").last, author["slug"]] }
    site.data["authors"] = sorted
    sorted.each { |author| site.pages << page(site, author) }
  end

  private

  # Sets the book's `authors` and `byline`; returns the authors.
  def credit(book)
    parts = book.data["author"].to_s.gsub(/\s+/, " ").strip.split(SEPARATOR).reject(&:empty?)
    book.data["byline"] = parts.map do |part|
      part.match?(/\A#{SEPARATOR}\z/) ? { "text" => part } : { "text" => part, "url" => url(part) }
    end
    book.data["authors"] = book.data["byline"].select { |part| part["url"] }.map do |part|
      { "name" => part["text"], "slug" => slug(part["text"]), "url" => part["url"] }
    end
  end

  def canonical(name)
    @aliases.fetch(name, name)
  end

  def slug(name)
    Jekyll::Utils.slugify(canonical(name), :mode => "latin")
  end

  def url(name)
    "/authors/#{slug(name)}/"
  end

  def page(site, author)
    Jekyll::PageWithoutAFile.new(site, site.source, "authors/#{author["slug"]}", "index.html").tap do |page|
      page.data.merge!(
        "layout"      => "author",
        "title"       => "Books by #{author["name"]}",
        "description" => description(site, author),
        "author_page" => author
      )
    end
  end

  # The author's name and book titles: full titles when they fit a search result,
  # else the titles before the colon, as many as fit.
  def description(site, author)
    lead = "Books by #{author["name"]} on #{site.config["title"]}: "
    full = author["books"].map { |book| book.data["title"].strip }
    short = full.map { |title| title.split(":").first.strip }
    lists = [full] + short.size.downto(1).map { |count| short.first(count) }
    lists.map { |titles| "#{lead}#{titles.join("; ")}" }.find { |text| text.size <= DESCRIPTION_MAX } ||
      "#{lead}#{short.first}"
  end
end
