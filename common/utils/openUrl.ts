import { execa } from 'execa'

// Command that opens a link in the default browser.
export const urlOpener = process.platform === 'darwin' ? 'open' : 'xdg-open'

export async function openUrl(url: string) {
  await execa(urlOpener, [url])
}
