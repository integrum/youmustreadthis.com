require "spec_helper"

RSpec.describe "Author pages" do
  it "opens an author from a book's byline, lists their books and leads back to the book" do
    visit "/books/phoenix-project/"
    expect(page).to have_css("h1 + p", exact_text: "by Gene Kim, Kevin Behr, and George Spafford")
    expect_covers_to_load
    show find("h1")
    proof_shot "Book page: each author links to their page"

    click_link "Kevin Behr"
    expect(page).to have_current_path("/authors/kevin-behr/")
    expect(page).to have_css("h1", exact_text: "Books by Kevin Behr")
    expect(page).to have_css("[data-author-book]", count: 1)
    expect(page).to have_css("[data-author-book] p", exact_text: "by Gene Kim, Kevin Behr, and George Spafford")
    expect(page).to have_link("Gene Kim", href: "/authors/gene-kim/")
    expect(page).to have_no_link("Kevin Behr", exact: true)
    expect_covers_to_load
    expect_page_to_fit
    proof_shot "Author page"

    find("[data-author-book] h2 a").click
    expect(page).to have_current_path("/books/phoenix-project/")
  end

  it "lists both books of an author whose name has two forms on one page" do
    visit "/books/pragmatic-programmer/"
    click_link "Andrew Hunt"
    expect(page).to have_css("h1", exact_text: "Books by Andy Hunt")
    expect(page).to have_css("[data-author-book]", count: 2)
    expect(page).to have_css("[data-author-book='pragmatic-programmer']")
    expect(page).to have_css("[data-author-book='pragmatic-thinking-and-learning']")
    expect_covers_to_load
    expect_page_to_fit
    proof_shot "Author page with two books"
  end

  it "is linked from the 404 page" do
    visit "/no-such-page/"
    section = find("section[aria-labelledby='all-authors-heading']")
    expect(section).to have_css("[data-author] a", minimum: 10)
    expect_covers_to_load
    expect_page_to_fit
    show section
    proof_shot "404 page: authors"
    section.click_link "Brené Brown"
    expect(page).to have_css("h1", exact_text: "Books by Brené Brown")
  end
end
