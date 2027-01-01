import { crc32 } from 'node:zlib'

// A deterministic, uncompressed ZIP of these small, first-party files. The web
// runtime and the worker container do not need an archiver or a build tool.
export async function packageExtension() {
  const files = ['manifest.json', 'newtab.html', 'newtab.js', 'newtab.css', 'icon.png']
  const local: Buffer[] = [],
    central: Buffer[] = []
  let offset = 0
  for (const name of files) {
    const source =
      name === 'icon.png' ? 'web/public/android-chrome-192x192.png' : 'web/new-tab/' + name
    const data = Buffer.from(await Bun.file(source).arrayBuffer())
    const filename = Buffer.from(name)
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20)
    common.writeUInt16LE(33, 8) // DOS date, 1980-01-01
    common.writeUInt32LE(crc32(data), 10)
    common.writeUInt32LE(data.length, 14)
    common.writeUInt32LE(data.length, 18)
    common.writeUInt16LE(filename.length, 22)
    const header = Buffer.concat([Buffer.from('504b0304', 'hex'), common, filename])
    const dir = Buffer.concat([
      Buffer.from('504b01021400', 'hex'),
      common,
      Buffer.alloc(14),
      filename
    ])
    dir.writeUInt32LE(offset, 42)
    local.push(header, data)
    central.push(dir)
    offset += header.length + data.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  await Bun.write('web/public/csbuddy-start.zip', Buffer.concat([...local, directory, end]))
}
