import { ImageResponse } from 'next/og'
export const size = { width: 1200, height: 630 }
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 90,
        background: '#111113',
        color: '#edeef0',
        fontSize: 88
      }}
    >
      <div style={{ color: '#86ead4', fontSize: 44, marginBottom: 46 }}>CS Resources</div>
      <div>Computer Science</div>
      <div>Resource Archive</div>
    </div>,
    size
  )
}
