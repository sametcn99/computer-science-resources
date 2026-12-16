// The smoke service also runs on an internal network with no internet access.
Object.assign(globalThis, {
  fetch: async (url: string, init: RequestInit) => {
    const method = url.split('/').at(-1)!
    if (method === 'editMessageText') {
      const { message_id } = JSON.parse(String(init.body))
      return Response.json({ ok: message_id === 42, result: { message_id } })
    }
    const responses: Record<string, object> = {
      getMe: { id: 1 },
      getChat: { id: -100123, type: 'channel' },
      getChatMember: { status: 'administrator', can_post_messages: true },
      sendMessage: { message_id: 42 },
      sendRichMessage: { message_id: 42 }
    }
    const result = responses[method]
    return Response.json({ ok: !!result, result })
  }
})
