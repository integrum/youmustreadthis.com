# What the specs in spec/system/ share besides Capybara and proof_shot.
module PageHelpers
  REPO = File.expand_path("../..", __dir__)

  def book_count = Dir[File.join(REPO, "_books/*.md")].size
  def path_count = Dir[File.join(REPO, "_paths/*.md")].size

  # Puts an element at the top of the window and keeps it there when proof_shot resizes the window.
  def show(element)
    element.execute_script(<<~JS)
      const show = () => this.scrollIntoView({ block: "start" });
      if (window.keepShown) removeEventListener("resize", window.keepShown);
      addEventListener("resize", window.keepShown = show);
      show();
    JS
  end

  # Loads every cover, the lazy ones too, so no screenshot has an empty one.
  def expect_covers_to_load
    broken = page.evaluate_async_script(<<~JS)
      const done = arguments[0];
      const covers = [...document.images];
      for (const cover of covers) cover.loading = "eager";
      Promise.all(covers.map((cover) => cover.decode().then(() => null, () => cover.src)))
        .then((sources) => done(sources.filter(Boolean)));
    JS
    expect(page).to have_css("img", visible: :all)
    expect(broken).to eq([])
  end

  # The page shares as a large card of its own image in img/social/. Returns the image's path.
  def expect_own_social_card(name)
    content = ->(key) { find("meta[name='#{key}'], meta[property='#{key}']", visible: false)[:content] }
    image = content["og:image"]
    expect(image).to match(%r{\Ahttps://youmustreadthis\.com/img/social/#{name}-\h{8}\.jpg\z})
    expect(content["twitter:image"]).to eq(image)
    expect(content["twitter:card"]).to eq("summary_large_image")
    expect([content["og:image:width"], content["og:image:height"]]).to eq(%w[1200 630])
    URI.parse(image).path
  end

  # Opens an image by itself, as a card reader gets it.
  def visit_social_card(path)
    visit path
    expect(page.evaluate_script("[document.images[0].naturalWidth, document.images[0].naturalHeight]")).to eq([1200, 630])
  end

  # No sideways scrolling at either of proof_shot's sizes.
  def expect_page_to_fit
    before = page.current_window.size
    ProofShot::VIEWPORTS.each do |name, size|
      page.current_window.resize_to(*size)
      width = page.evaluate_script("document.documentElement.scrollWidth")
      expect(width).to be <= size[0], "the page is #{width}px wide in the #{size[0]}px #{name} window"
    end
  ensure
    page.current_window.resize_to(*before) if before
  end
end
