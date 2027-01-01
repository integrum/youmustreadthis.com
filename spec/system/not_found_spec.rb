require "spec_helper"

RSpec.describe "404 page" do
  it "answers an unknown path with the way home and every book" do
    visit "/no-such-page/"
    expect(page.status_code).to eq(404)
    expect(page).to have_css("h1", text: "Page not found")
    expect(page).to have_link("Go to the homepage", href: "/")
    expect(page).to have_css("[data-more-book]", count: book_count)
    expect_covers_to_load
    expect_page_to_fit
    proof_shot "404 page"
  end
end
