require "spec_helper"

RSpec.describe "Reading paths" do
  it "lists every path" do
    visit "/paths/"
    expect(page).to have_css("h1", text: "Reading Paths by Goal")
    expect(page).to have_css("[data-path-card] h2 a", count: path_count)
    expect_page_to_fit
    proof_shot "Reading paths"
  end

  it "shows a path's books and links to the other paths" do
    visit "/paths/"
    click_link "Engineering Craft Books"
    expect(page).to have_css("h1", text: "Engineering Craft Books")
    expect(page).to have_css("[data-path-book]", minimum: 3)
    expect_covers_to_load
    expect_page_to_fit

    section = find("section[aria-labelledby='other-paths-heading']")
    expect(section).to have_css("[data-other-path]", count: path_count - 1)
    expect(section).to have_no_css("[data-other-path='engineering-craft']")
    show section
    proof_shot "Reading path: other reading paths"
  end
end
