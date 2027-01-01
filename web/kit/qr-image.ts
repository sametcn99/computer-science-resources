import qr from 'qrcode-generator'
import { type Operation, requireInput } from './operation'
qr.stringToBytes = (s) => [...new TextEncoder().encode(s)]
export const run: Operation = ({ text, mode }) => {
  requireInput(
    text && qr.stringToBytes(text).length <= 1000,
    'Enter 1 to 1,000 bytes of UTF-8 text.'
  )
  const code = qr(0, mode === 'High' ? 'H' : mode === 'Low' ? 'L' : 'M')
  code.addData(text, 'Byte')
  code.make()
  return code.createDataURL(6, 24)
}
