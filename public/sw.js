self.addEventListener('push', (event) => {
  let data = { title: 'IngatObat', body: 'Ada pengingat obat untuk Anda.', url: '/notifikasi' }
  if (event.data) {
    try { data = { ...data, ...event.data.json() } }
    catch { data.body = event.data.text() }
  }
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/uploads/logo-ingatobat.webp',
    badge: '/uploads/logo-ingatobat.webp',
    tag: data.tag || 'ingatobat-notification',
    renotify: true,
    data: { url: data.url || '/notifikasi' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/notifikasi', self.location.origin).href
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of clientsList) {
      if ('focus' in client) {
        if ('navigate' in client) await client.navigate(target)
        return client.focus()
      }
    }
    return self.clients.openWindow(target)
  })())
})
