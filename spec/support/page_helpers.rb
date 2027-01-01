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
