require "rack"

# The built site in _site/, served the way Netlify serves it: /books/ is books/index.html, and an unknown path is
# 404.html with status 404.
class BuiltSite
  ROOT = File.expand_path("../../_site", __dir__)

  # Why _site/ can't be tested, or nil when it can.
  def self.problem
    home = File.join(ROOT, "index.html")
    css = File.join(ROOT, "assets/css/style.css")
    return "_site/ is not built. Run `npm run build` first." unless File.exist?(home) && File.exist?(css)

    "_site/ is a production build, whose covers load only on Netlify. Run `npm run build` without JEKYLL_ENV." if
      File.read(home).include?("/.netlify/images")
  end

  def initialize
    @files = Rack::Files.new(ROOT)
  end

  def call(env)
    path = env["PATH_INFO"]
    path += "index.html" if path.end_with?("/")
    response = @files.call(env.merge("PATH_INFO" => path))
    response[0] == 404 ? not_found : response
  end

  private

  def not_found
    [ 404, { "content-type" => "text/html" }, [ File.read(File.join(ROOT, "404.html")) ] ]
  end
end
