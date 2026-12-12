import { config } from './config'
import { message, sample } from './message'
import { publisher } from './publisher'

const action = process.argv[2]
const settings = config()
if (action === 'preview')
  console.log(message(sample, settings ?? { silent: true, previews: false }))
else {
  if (!settings) throw Error('Configure TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL')
  const api = publisher(settings)
  const chat = await api.check()
  console.log('Verified posting permission for', settings.channel)
  if (action === 'test-message')
    console.log('Sent test message', await api.send(chat, message(sample, settings)))
}
