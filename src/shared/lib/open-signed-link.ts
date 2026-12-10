/**
 * Opens a link that must be fetched first (a signed CV link) in a new tab. The tab is opened during the click,
 * before the request, so the browser does not treat it as a pop-up; it closes again when the request fails.
 */
export async function openSignedLink(fetchUrl: () => Promise<string | undefined>): Promise<boolean> {
  const tab = window.open("about:blank", "_blank");
  try {
    const url = await fetchUrl();
    if (!url) throw new Error("No link");
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
    return true;
  } catch {
    tab?.close();
    return false;
  }
}
