// The smoke service also runs on an internal network with no internet access.
Object.assign(globalThis, {
  fetch: async (url: string) => {
    const responses: Record<string, object> = {
      getMe: { id: 1 },
      getChat: { id: -100123, type: 'channel' },
      getChatMember: { status: 'administrator', can_post_messages: true },
      sendMessage: { message_id: 42 }
    }
    const result = responses[url.split('/').at(-1)!]
    return Response.json({ ok: !!result, result })
  }
})
