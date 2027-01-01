require "spec_helper"

# No proof_shot: the feed adds nothing a person sees on a page.
RSpec.describe "Atom feed" do
  it "is found from a page's head and is well-formed XML with every book" do
    visit "/"
    feed = page.evaluate_async_script(<<~JS)
      const done = arguments[0];
      const link = document.querySelector('link[rel="alternate"][type="application/atom+xml"]');
      fetch(link.href).then(async (response) => {
        const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
        done({
          status: response.status,
          error: xml.querySelector("parsererror")?.textContent,
          root: [xml.documentElement.namespaceURI, xml.documentElement.localName],
          entries: xml.querySelectorAll("feed > entry").length,
        });
      }).catch((error) => done({ error: String(error) }));
    JS
    expect(feed["error"]).to be_nil
    expect(feed["status"]).to eq(200)
    expect(feed["root"]).to eq([ "http://www.w3.org/2005/Atom", "feed" ])
    expect(feed["entries"]).to eq(book_count)
  end
end
