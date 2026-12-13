import { HomePage, homeInfo } from './home'
import { metadataFor } from './seo'

export const revalidate = 300
export const metadata = metadataFor(homeInfo)
export default HomePage
