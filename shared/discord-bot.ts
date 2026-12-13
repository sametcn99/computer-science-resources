export function discordInvite(id = process.env.DISCORD_APPLICATION_ID) {
  if (id && /^[1-9]\d{16,19}$/.test(id) && BigInt(id) < 2n ** 64n)
    return 'https://discord.com/oauth2/authorize?client_id=' + id
}
