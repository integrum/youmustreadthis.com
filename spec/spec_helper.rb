require "capybara/rspec"
require "capybara/cuprite"
require_relative "support/built_site"
require_relative "support/page_helpers"
require_relative "support/proof_shot"

browser = ENV["BROWSER_PATH"] || Ferrum::Browser::Options::Chrome.options.detect_path

Capybara.register_driver(:cuprite) do |app|
  Capybara::Cuprite::Driver.new(
    app,
    window_size: ProofShot::VIEWPORTS.fetch("desktop"),
    # Every request to another host is blocked.
    url_allowlist: [ %r{\Ahttp://127\.0\.0\.1[:/]} ],
    js_errors: true,
    process_timeout: 30,
    timeout: 15
  )
end
Capybara.app = BuiltSite.new
Capybara.server = :webrick
Capybara.default_driver = :cuprite

RSpec.configure do |config|
  config.disable_monkey_patching!
  config.define_derived_metadata(file_path: %r{/spec/system/}) { |metadata| metadata[:type] = :system }
  config.include Capybara::DSL, type: :system
  config.include Capybara::RSpecMatchers, type: :system
  config.include PageHelpers, type: :system

  config.before(:suite) do
    if browser
      problem = BuiltSite.problem
      abort problem if problem
    elsif ENV["CI"]
      abort "No Chrome or Chromium found, and CI must not skip the browser tests."
    else
      warn "Skipped the browser tests: no Chrome or Chromium found. Install one, or set BROWSER_PATH."
    end
  end
  config.before(type: :system) { skip "no Chrome or Chromium found" unless browser }
end
