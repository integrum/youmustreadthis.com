require "json"
require "fileutils"

# Story 13.115: the proof a story that changes a screen leaves behind. `proof_shot "caption"` in a system spec saves the
# page as it stands twice, at phone and at desktop size, into the directory KEEPER_PROOF_DIR names (the runner sets it to
# .keeper/proof/ in the worktree, git-excluded), with a manifest.json listing every shot in call order. The window is
# put back at its earlier size afterwards. With the variable unset it does nothing at all, so CI and an ordinary local
# run are unchanged. A proof shot never fails a spec: whatever goes wrong is a warning.
#
# The directory holds at most LIMIT screenshots of each spec file; past that nothing more of that file is saved and the
# manifest's `cut` lists what was left out. The limit is per spec file (Story 13.118) so a full suite run can never
# crowd out the screenshots of the spec the run changed: the runner sends only those (KeeperRunner::Proof), at most
# LIMIT of them. A spec file's earlier shots are replaced the next time that file runs, so running a spec again while
# fixing it never fills the directory with stale pictures.
#
# The runner's briefs carry the Proof rule for a worktree that has this file (KeeperRunner::PROOF_HELPER_PATHS).
#
# Story 13.120: this file is the one source of the helper for every repository. For a repository with Capybara browser
# tests and no helper, Keeper's runner hands a run this file and the run commits it (spec/support/proof_shot.rb, or
# test/support/proof_shot.rb beside Minitest system tests), so it depends on nothing of Keeper's: RSpec system and
# feature specs or ActionDispatch::SystemTestCase, on Cuprite or on Selenium with Chrome. Under a driver with no
# browser (rack_test) a proof shot only warns.
module ProofShot
  ENV_KEY = "KEEPER_PROOF_DIR".freeze
  VIEWPORTS = { "phone" => [ 390, 844 ], "desktop" => [ 1440, 900 ] }.freeze
  LIMIT = 20
  MANIFEST = "manifest.json".freeze

  # The spec files whose earlier shots this process has already replaced.
  @started = {}
  class << self
    attr_reader :started

    def dir
      value = ENV[ENV_KEY].to_s.strip
      value.empty? ? nil : File.expand_path(value)
    end

    # One shot's turn at the manifest, under a file lock (parallel_rspec runs several processes). The block gets the
    # manifest and returns the file name to save, or nil when the limit cut it.
    def record(dir, spec:, caption:, viewport:, size:, path:)
      FileUtils.mkdir_p(dir)
      File.open(File.join(dir, ".lock"), File::RDWR | File::CREAT, 0o600) do |lock|
        lock.flock(File::LOCK_EX)
        manifest = read(dir)
        # Saved before the screenshot is tried: a shot that then fails must not leave the manifest listing deleted files.
        (forget(dir, manifest, spec) and write(dir, manifest)) unless started[[ dir, spec ]]
        started[[ dir, spec ]] = true
        entry = { "caption" => caption, "viewport" => viewport, "width" => size[0], "height" => size[1], "spec" => spec, "path" => path }
        file = nil
        if manifest["shots"].count { _1["spec"] == spec } >= LIMIT
          manifest["cut"] << entry
        else
          file = file_name(manifest, spec, caption, viewport)
          yield File.join(dir, file)
          manifest["shots"] << entry.merge("file" => file)
        end
        write(dir, manifest)
        file
      end
    end

    private

    def read(dir)
      data = JSON.parse(File.read(File.join(dir, MANIFEST)))
      { "limit" => LIMIT, "shots" => Array(data["shots"]).grep(Hash), "cut" => Array(data["cut"]).grep(Hash) }
    rescue SystemCallError, JSON::ParserError, TypeError
      { "limit" => LIMIT, "shots" => [], "cut" => [] }
    end

    # A spec file running again replaces what it saved before.
    def forget(dir, manifest, spec)
      mine, manifest["shots"] = manifest["shots"].partition { _1["spec"] == spec }
      mine.each { FileUtils.rm_f(File.join(dir, File.basename(_1["file"].to_s))) unless _1["file"].to_s.empty? }
      manifest["cut"].reject! { _1["spec"] == spec }
      true
    end

    def file_name(manifest, spec, caption, viewport)
      taken = manifest["shots"].map { _1["file"] }
      base = "#{slug(File.basename(spec, '.rb'))}-#{slug(caption)}"
      (1..).each do |n|
        name = "#{base}#{"-#{n}" if n > 1}-#{viewport}.png"
        return name unless taken.include?(name)
      end
    end

    def slug(text) = text.to_s.downcase.gsub(/[^a-z0-9]+/, "-").gsub(/\A-+|-+\z/, "")[0, 60].then { _1.empty? ? "shot" : _1 }

    def write(dir, manifest)
      manifest["shots"].each_with_index { |shot, i| shot["order"] = i + 1 }
      manifest["cut_count"] = manifest["cut"].size
      File.write(File.join(dir, MANIFEST), "#{JSON.pretty_generate(manifest)}\n")
    end
  end

  # Saves the page at phone and desktop size. Returns the file names saved (none with KEEPER_PROOF_DIR unset).
  def proof_shot(caption)
    dir = ProofShot.dir
    return [] unless dir

    window = page.current_window
    before = window.size
    spec = proof_spec_file
    path = URI.parse(page.current_url).request_uri
    VIEWPORTS.filter_map do |viewport, size|
      ProofShot.record(dir, spec:, caption: caption.to_s, viewport:, size:, path:) do |file|
        proof_resize(window, size)
        proof_capture(file, size)
      end
    end
  rescue StandardError => e
    warn "proof_shot #{caption.inspect} skipped: #{e.class}: #{e.message}"
    []
  ensure
    restore_window(window, before)
  end

  private

  # The test file taking the shot, relative to the repository: RSpec's current example, else (Minitest) where the
  # running test method is defined.
  def proof_spec_file
    example = RSpec.current_example if defined?(RSpec) && RSpec.respond_to?(:current_example)
    file = example ? example.metadata[:file_path] : (method(name).source_location&.first if respond_to?(:name))
    file.to_s.delete_prefix("#{Dir.pwd}/").delete_prefix("./")
  end

  def proof_cuprite? = page.driver.class.name.to_s.include?("Cuprite")

  # Chrome's own handle under Selenium (nil for any other driver or browser): it takes the viewport's size directly,
  # where a window can't be made as narrow as a phone.
  def proof_chrome
    return if proof_cuprite?

    browser = page.driver.browser
    browser if browser.respond_to?(:execute_cdp)
  end

  def proof_resize(window, size)
    chrome = proof_chrome
    return window.resize_to(*size) unless chrome

    chrome.execute_cdp("Emulation.setDeviceMetricsOverride", width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false)
    @proof_emulated = true
  end

  # Cuprite clips the screenshot to the viewport by hand (viewport_area); any other driver's screenshot is the viewport.
  def proof_capture(file, size)
    area = viewport_area(size)
    proof_cuprite? ? page.save_screenshot(file, area:) : page.save_screenshot(file)
  end

  # After a resize: two animation frames, so the page is laid out and painted at the new size, then where it is scrolled
  # to. The screenshot is clipped to that viewport by hand: Chrome's own viewport capture of a scrolled page comes out
  # shifted down by the scroll offset, blank at the top.
  def viewport_area(size)
    x, y = page.evaluate_async_script("requestAnimationFrame(() => requestAnimationFrame(() => arguments[0]([scrollX, scrollY])))")
    { x:, y:, width: size[0], height: size[1] }
  end

  def restore_window(window, before)
    if @proof_emulated
      @proof_emulated = false
      proof_chrome&.execute_cdp("Emulation.clearDeviceMetricsOverride")
    end
    window.resize_to(*before) if before && window.size != before
  rescue StandardError => e
    warn "proof_shot couldn't restore the window: #{e.class}: #{e.message}"
  end
end

if defined?(RSpec) && RSpec.respond_to?(:configure)
  RSpec.configure { |c| %i[system feature].each { |type| c.include ProofShot, type: } }
elsif defined?(ActionDispatch::SystemTestCase)
  ActionDispatch::SystemTestCase.include(ProofShot)
end
