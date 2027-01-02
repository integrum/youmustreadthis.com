# frozen_string_literal: true

# The one order of site.books: by reading path (`order`), then by place in that path.
# A book in several paths counts only in the first, so each book is listed once.
# The homepage, library, previous/next links, "More books", feed and JSON-LD all
# follow site.books, so they agree.
#
# Sets site.data.book_groups, the homepage's categories: [{ path, books }].
class BookOrder < Jekyll::Generator
  # Before authors.rb, which lists each author's books in this order.
  priority :highest

  def generate(site)
    books = site.collections["books"].docs
    left = books.to_h { |book| [book.data["slug"], book] }
    groups = site.collections["paths"].docs.sort_by { |path| path.data["order"] }.map do |path|
      { "path" => path, "books" => Array(path.data["books"]).filter_map { |item| left.delete(item["slug"]) } }
    end
    unless left.empty?
      raise Jekyll::Errors::FatalException, "Not in any reading path: #{left.keys.join(", ")}. Add each book to a file in _paths/."
    end

    books.replace(groups.flat_map { |group| group["books"] })
    site.data["book_groups"] = groups.reject { |group| group["books"].empty? }
  end
end
