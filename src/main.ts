import { createApp } from 'vue'
import './style.css'
import App from './App.vue'

createApp(App).mount('#app')

const manifestLink = document.createElement('link')
manifestLink.rel = 'manifest'
manifestLink.href = './manifest.webmanifest'
document.head.appendChild(manifestLink)

const appleIcon = document.createElement('link')
appleIcon.rel = 'apple-touch-icon'
appleIcon.href = './icons/icon-192.png'
document.head.appendChild(appleIcon)

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.error('Service worker konnte nicht registriert werden.', error)
    })
  })
}
