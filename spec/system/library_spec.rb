require "spec_helper"

RSpec.describe "Book library and finder" do
  before do
    visit "/books/"
    expect_covers_to_load
  end

  it "shows the finder and every book" do
    expect(page).to have_css("h1", text: "Book Library and Finder")
    expect(page).to have_field(type: "radio", name: "goal", count: path_count)
    expect(page).to have_css("[data-library-book]", count: book_count)
    expect_page_to_fit
    proof_shot "Book library"
  end

  it "searches the books" do
    fill_in "Search by title, author or theme", with: "pragmatic"
    expect(page).to have_css("[data-library-book='pragmatic-programmer']")
    expect(page).to have_no_css("[data-library-book='antifragile']")
    shown = all("[data-library-book]").size
    expect(page).to have_css("[data-library-count]", text: "#{shown} of #{book_count} books")
    expect(page).to have_current_path("/books/?q=pragmatic")
    expect_page_to_fit
    show find("section[aria-labelledby='library-heading']")
    proof_shot "Book library: search for \"pragmatic\""
  end

  it "recommends a book for a goal and a focus" do
    choose "Engineering Craft Books"
    choose "DevOps and the whole system"
    result = find("[data-finder-result]")
    expect(result).to have_css("h3", text: "The Phoenix Project")
    expect(result).to have_link("Why you must read it", href: "/books/phoenix-project/")
    expect_page_to_fit
    show result
    proof_shot "Book finder: a recommended book"
  end

  it "shares as a card of its own" do
    visit_social_card expect_own_social_card("library")
    proof_shot "Social preview image: library"
  end
end
