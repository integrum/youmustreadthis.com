require "spec_helper"

RSpec.describe "Book page" do
  before do
    visit "/books/phoenix-project/"
    expect_covers_to_load
  end

  it "shows the book, why to read it and where to buy it" do
    expect(page).to have_css("h1", text: "The Phoenix Project")
    expect(page).to have_css("h2", text: /Why you must read it/i)
    # Only looked at: a spec never follows an Amazon link.
    expect(page).to have_link(text: /\AView ".+" on Amazon\z/, href: /amazon\.com|amzn\.to/)
    expect_page_to_fit
    proof_shot "Book page"
  end

  it "links to every other book" do
    section = find("section[aria-labelledby='more-books-heading']")
    expect(section).to have_css("h2", text: "More books you must read")
    expect(section).to have_css("a[rel=prev]")
    expect(section).to have_css("a[rel=next]")
    expect(section).to have_css("[data-more-book]", count: book_count - 1)
    expect(section).to have_no_css("[data-more-book='phoenix-project']")
    show section
    proof_shot "Book page: more books you must read"
  end
end
