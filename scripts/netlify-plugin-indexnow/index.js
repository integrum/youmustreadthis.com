// Local Netlify build plugin (see [[plugins]] in netlify.toml). Netlify runs onSuccess after the
// deploy is live, so the search engines can read the key file and the new pages at once.
// Netlify rejects any export that is not a build event: shared code goes in submit.js.
import { submitSitemap } from "./submit.js";

export const onSuccess = ({ constants }) => submitSitemap(constants.PUBLISH_DIR);
