require "spec_helper"

# Story 2.3: the first books added since 2015.
RSpec.describe "New books" do
  {
    "leadership-and-management" => {
      "turn-the-ship-around" => [ "L. David Marquet" ],
      "five-dysfunctions-of-a-team" => [ "Patrick Lencioni" ]
    },
    "engineering-craft" => {
      "clean-code" => [ "Robert C. Martin" ],
      "refactoring" => [ "Martin Fowler" ],
      "accelerate" => [ "Nicole Forsgren", "Jez Humble", "Gene Kim" ]
    },
    "mindset-and-resilience" => {
      "grit" => [ "Angela Duckworth" ],
      "mans-search-for-meaning" => [ "Viktor Frankl" ],
      "obstacle-is-the-way" => [ "Ryan Holiday" ]
    },
    "team-communication" => {
      "crucial-conversations" => [ "Kerry Patterson", "Joseph Grenny", "Ron McMillan", "Al Switzler" ]
    }
  }.each do |path, books|
    it "are on the #{path} path, each with a page that links its authors" do
      visit "/paths/#{path}/"
      expect_covers_to_load
      expect_page_to_fit
      books.each_key { |slug| expect(page).to have_css("[data-path-book='#{slug}'] h2 a[href='/books/#{slug}/']") }
      show find("[data-path-book='#{books.keys.first}']")
      proof_shot "Reading path with new books: #{path}"

      books.each do |slug, authors|
        visit "/books/#{slug}/"
        authors.each { |author| expect(find("h1 + p")).to have_link(author, href: %r{/authors/[a-z-]+/\z}) }
        expect(page).to have_link(text: /\AView ".+" on Amazon\z/, href: %r{\Ahttps://www\.amazon\.com/dp/\w{10}/\z})
        expect(page).to have_css("[data-reading-path='#{path}']")
        expect_covers_to_load
        expect_page_to_fit
      end
      proof_shot "New book page: #{books.keys.last}"
    end
  end

  it "lists a returning author's books together" do
    visit "/books/accelerate/"
    click_link "Gene Kim"
    expect(page).to have_css("h1", exact_text: "Books by Gene Kim")
    expect(page).to have_css("[data-author-book]", count: 2)
    expect_covers_to_load
    expect_page_to_fit
    proof_shot "Author page: Gene Kim, now with two books"
  end
end
