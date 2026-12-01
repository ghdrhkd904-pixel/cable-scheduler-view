'use strict';
// No tokens, editing credentials, database, external SDKs, or analytics.
window.ScheduleReadModel = Object.freeze({
  interval: 60000,
  async load() {
    const key = new URLSearchParams(location.hash.slice(1)).get('k');
    if (!key || !/^[A-Za-z0-9_-]{43}$/.test(key)) throw Error('공유 링크에 조회 열쇠가 없습니다. 담당자가 보낸 전체 링크를 열어 주세요.');
    if (!globalThis.crypto?.subtle) throw Error('HTTPS 주소를 지원하는 최신 Edge 또는 Chrome에서 열어 주세요.');
    const response = await fetch('./schedule.enc.json?t=' + Date.now(), {cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'});
    if (!response.ok) throw Error('공유 일정이 아직 게시되지 않았거나 배포 중입니다. 잠시 후 최신 공유본 확인을 눌러 주세요.');
    const envelope = await response.json();
    const schema = 'cable-scheduler.read-model.v1';
    if (envelope.schema !== schema || envelope.algorithm !== 'AES-256-GCM') throw Error('지원하지 않는 공유 형식입니다. 담당자에게 문의하세요.');
    const bytes = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
    try {
      const imported = await crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['decrypt']);
      const decoded = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(envelope.iv), additionalData:new TextEncoder().encode(schema)}, imported, bytes(envelope.ciphertext));
      const value = JSON.parse(new TextDecoder().decode(decoded));
      if (value.schema !== schema || !Array.isArray(value.phases) || !Array.isArray(value.resources)) throw Error();
      return value;
    } catch { throw Error('조회 열쇠가 맞지 않거나 공유 파일을 확인할 수 없습니다. 담당자가 보낸 최신 링크를 다시 열어 주세요.'); }
  }
});
