import { download } from '../../download'

export const config = { api: { responseLimit: false, bodyParser: false } }
export default download('scalar.js', 'text/javascript')
