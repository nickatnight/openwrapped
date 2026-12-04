export type Format = { name: string; w: number; h: number }

export const formats: [Format, ...Format[]] = [
  { name: '9:16 (Stories, TikTok)', w: 1080, h: 1920 },
  { name: '1:1 (Feed)', w: 1080, h: 1080 },
  { name: '16:9 (YouTube)', w: 1920, h: 1080 },
]
