// shortcut: UA sniffing misses unknown apps. Upgrade if save events show a gap.
const tokens =
  /Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|LinkedInApp|Snapchat|\bLine\/|; wv\)/

/** Whether the page runs in an app's own browser, where downloads often fail. */
export const inAppBrowser = (userAgent: string) => tokens.test(userAgent)
