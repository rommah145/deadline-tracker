import { supabase } from './supabase'

/** ios-install: на iPhone сповіщення працюють лише у встановленому застосунку */
export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const registration = async () => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined)

export async function getPushState(): Promise<PushState> {
  const installed = matchMedia('(display-mode: standalone)').matches
  if (!('PushManager' in window) || !('Notification' in window)) {
    return isIos() && !installed ? 'ios-install' : 'unsupported'
  }
  const reg = await registration()
  if (!reg) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return (await reg.pushManager.getSubscription()) ? 'on' : 'off'
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: endpoint,
    p_key: keys!.p256dh,
    p_auth: keys!.auth,
  })
  if (error) throw error
}

export async function enablePush() {
  // Дозвіл треба просити одразу після натискання, до інших запитів
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Сповіщення не дозволено. Увімкніть їх для цього сайту в налаштуваннях браузера.')
  }
  const { data: key, error } = await supabase.rpc('vapid_public_key')
  if (error) throw error
  if (!key) throw new Error('Сервер нагадувань ще не запущено. Спробуйте за кілька хвилин.')
  const { pushManager } = await navigator.serviceWorker.ready
  let subscription: PushSubscription
  try {
    subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  } catch (e) {
    // Підписка зі старим ключем сервера заважає створити нову
    const old = await pushManager.getSubscription()
    if (!old) {
      console.error(e)
      throw new Error('Браузер не зміг увімкнути сповіщення. Перевірте, чи вони дозволені в системі.')
    }
    await old.unsubscribe()
    subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  }
  try {
    await save(subscription)
  } catch (e) {
    await subscription.unsubscribe()
    throw e
  }
}

export async function disablePush() {
  const subscription = await (await registration())?.pushManager?.getSubscription()
  if (!subscription) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint)
  await subscription.unsubscribe()
}

/** Після входу пристрій належить тому, хто увійшов */
export async function syncPush() {
  const subscription = await (await registration())?.pushManager?.getSubscription()
  if (subscription) await save(subscription)
}
