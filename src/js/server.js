const express = require('express')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const mime = require('mime-types')

const UPLOAD_DIR = path.join(__dirname, 'uploads')
if(!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR)

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9.\-_,]/g,'_')
    cb(null, safeName)
  }
})

const upload = multer({ storage })
const app = express()
const PORT = 3000

app.use('/', express.static(__dirname))

app.post('/upload', upload.single('file'), (req, res) => {
  if(!req.file) return res.status(400).json({ error: 'Arquivo não recebido' })
  const fileUrl = `${req.protocol}://${req.headers.host}/files/${encodeURIComponent(req.file.filename)}`
  res.json({ ok: true, filename: req.file.filename, url: fileUrl })
})

app.get('/files', (req, res) => {
  fs.readdir(UPLOAD_DIR, (err, files) => {
    if(err) return res.status(500).send('erro')
    const list = files.map(f => ({ name: f, url: `/files/${encodeURIComponent(f)}` }))
    let html = '<h1>Arquivos enviados</h1><ul>'
    list.forEach(it => html += `<li><a href="${it.url}">${it.name}</a></li>`)
    html += '</ul>'
    res.send(html)
  })
})

app.get('/files/:name', (req, res) => {
  const name = req.params.name
  const p = path.join(UPLOAD_DIR, name)
  if(!fs.existsSync(p)) return res.status(404).send('Not found')
  const type = mime.lookup(p) || 'application/octet-stream'
  res.setHeader('Content-Type', type)
  res.sendFile(p)
})

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://0.0.0.0:${PORT}`)
})


 const fileInput = document.getElementById('file')
    const dropzone = document.getElementById('dropzone')
    const sendBtn = document.getElementById('send')
    const progress = document.getElementById('progress')
    const status = document.getElementById('status')

    let files = []

    dropzone.addEventListener('dragover', e => {
      e.preventDefault()
      dropzone.classList.add('dragover')
    })

    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'))

    dropzone.addEventListener('drop', e => {
      e.preventDefault()
      dropzone.classList.remove('dragover')
      files = [...e.dataTransfer.files]
      renderPreview()
      status.textContent = `${files.length} arquivo(s) pronto(s)`
    })

    fileInput.addEventListener('change', e => {
      files = [...e.target.files]
      renderPreview()
      status.textContent = `${files.length} arquivo(s) selecionado(s)`
    });

    function renderPreview(){
      const prev = document.getElementById('preview')
      prev.innerHTML = ''
      files.forEach(f => {
        if(f.type.startsWith('image/')){
          const img = document.createElement('img')
          img.style.width = '100px'
          img.style.height = '100px'
          img.style.objectFit = 'cover'
          img.src = URL.createObjectURL(f)
          prev.appendChild(img)
        }
      })
    }

    sendBtn.addEventListener('click', async () => {
      if(files.length === 0){ status.textContent = 'Nenhum arquivo selecionado.'; return }

      let uploaded = 0

      for(const f of files){
        await uploadSingle(f)
        uploaded++
        status.textContent = `Enviado ${uploaded}/${files.length}`
      }

      status.textContent += ' — Concluído.'
    })

    function uploadSingle(file){
      return new Promise((resolve, reject) => {
        const url = '/upload'
        const form = new FormData()
        form.append('file', file)

        const xhr = new XMLHttpRequest()
        xhr.open('POST', url, true)

        xhr.upload.onprogress = e => {
          if(e.lengthComputable){
            const pct = Math.round((e.loaded / e.total) * 100)
            progress.style.display = ''
            progress.value = pct
          }
        }

        xhr.onload = () => {
          progress.style.display = 'none'
          progress.value = 0
          resolve()
        }

        xhr.onerror = () => reject()
        xhr.send(form)
      })
    }