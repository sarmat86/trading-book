import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchXPost, parseOembed, parseXUrl } from "./x-post";

const link = { postId: "20", url: "https://x.com/jack/status/20" };
const oembed = (body: string) => ({
  author_name: "jack",
  author_url: "https://twitter.com/jack",
  html: `<blockquote class="twitter-tweet"><p lang="en" dir="ltr">${body}</p>&mdash; jack (@jack) <a href="https://twitter.com/jack/status/20?ref_src=twsrc%5Etfw">March 21, 2006</a></blockquote>\n`,
});

describe("parseXUrl", () => {
  it.each([
    ["https://x.com/jack/status/20", link],
    ["https://twitter.com/jack/status/20?s=20&t=abc", link],
    ["  mobile.twitter.com/jack/status/20/photo/1 ", link],
    ["https://x.com/i/web/status/20", { postId: "20", url: "https://x.com/i/status/20" }],
    ["https://x.com/i/status/20", { postId: "20", url: "https://x.com/i/status/20" }],
  ])("reads %s", (raw, expected) => expect(parseXUrl(raw)).toEqual(expected));

  it.each(["", "abc", "https://x.com/jack", "https://evil.com/jack/status/20", "https://x.com.evil.com/jack/status/20", "https://notx.com/a/status/1"])(
    "rejects %j",
    (raw) => expect(parseXUrl(raw)).toBeNull(),
  );
});

describe("parseOembed", () => {
  it("reads text, author and date", () => {
    expect(parseOembed(oembed("Cut losses &amp; <b>wait</b>.<br><br>Don&#39;t chase &lt;b&gt;"), link)).toEqual({
      url: "https://x.com/jack/status/20", author: "jack", handle: "jack", postedOn: "2006-03-21",
      text: "Cut losses & wait.\n\nDon't chase <b>", truncated: false, hasMedia: false,
    });
  });

  it("notices cut text and images", () => {
    const post = parseOembed(oembed('Long story… <a href="https://t.co/a1">https://t.co/a1</a> <a href="https://t.co/b2">pic.twitter.com/b2</a>'), link);
    expect(post).toMatchObject({ text: "Long story… https://t.co/a1", truncated: true, hasMedia: true });
  });

  it("explains an answer it cannot read", () => {
    expect(() => parseOembed({}, link)).toThrow(/nie umiem odczytać/);
  });
});

describe("fetchXPost", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("explains when X is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));
    await expect(fetchXPost(link)).rejects.toThrow(/Nie udało się połączyć/);
  });

  it("reports a deleted post", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    await expect(fetchXPost(link)).rejects.toThrow(/Nie ma takiego wpisu/);
  });
});
