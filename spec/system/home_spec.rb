require "spec_helper"

RSpec.describe "Home page" do
  before do
    visit "/"
    expect_covers_to_load
  end

  it "opens with the headline and lists every book" do
    expect(page).to have_css("h1", text: "You must read these books")
    expect(page).to have_link("Try the book finder", href: "/books/#finder")
    expect(page).to have_css("#books h2", count: book_count)
    expect_page_to_fit
    proof_shot "Home page"
  end

  it "links to every reading path" do
    section = find("section[aria-labelledby='reading-paths-heading']")
    expect(section).to have_css("li h3 a[href^='/paths/']", count: path_count)
    expect(section).to have_link("See all reading paths", href: "/paths/")
    show section
    proof_shot "Home page: reading paths"
  end
end
