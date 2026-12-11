const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatProductPrice(cents: number) {
  return usd.format(cents / 100)
}
