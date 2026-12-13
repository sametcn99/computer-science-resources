import { download } from '../../download'

export const config = { api: { responseLimit: false, bodyParser: false } }
export default download('llms-full.txt', 'text/plain')
