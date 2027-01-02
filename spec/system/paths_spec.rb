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

  it "shares each path, and the list of paths, as a card of its own" do
    visit "/paths/"
    urls = all("[data-path-card] h2 a").map { |link| URI.parse(link[:href]).path }
    cards = { "reading-paths" => expect_own_social_card("reading-paths") }
    urls.each do |url|
      visit url
      slug = url.split("/").last
      cards[slug] = expect_own_social_card(slug)
    end
    expect(cards.size).to eq(path_count + 1)
    cards.each do |name, card|
      visit_social_card card
      proof_shot "Social preview image: #{name}"
    end
  end
end
