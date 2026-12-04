// shortcut: UA sniffing misses in-app browsers it has no token for, upgrade if save events show a gap.
const tokens =
  /Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|LinkedInApp|Snapchat|\bLine\/|; wv\)/

export const inAppBrowser = (userAgent: string) => tokens.test(userAgent)
