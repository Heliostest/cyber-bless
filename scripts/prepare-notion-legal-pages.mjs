import { mkdir, readFile, writeFile } from 'node:fs/promises';
import {
  legalEffectiveDate, privacySections, supportEmail, supportSections,
} from '../packages/app/src/legal-content.ts';
import { SUPPORTED_LOCALES } from '../packages/i18n/src/locales.ts';

const pageCopy = {
  'zh-Hans': {
    effectiveDate: '生效日期',
    developer: '开发者',
    contactTitle: '联系开发者',
    contact: '如对本应用有隐私或使用问题，请发邮件至 {email}。为定位问题，可说明 App 版本、设备型号、系统版本和复现步骤。请勿发送无关的敏感个人信息。',
    bundled: '以下说明适用于所有仪式均随安装包提供的版本。',
    internalUpdates: "内测版可在「我的」里手动检查并下载测试更新。此操作需要联网和有效的测试邀请码。更新服务会处理所需的连接、兼容性和授权信息。检查和下载更新不会上传心愿文字。",
    supportIntro: "在「今日」打开当天的互动场景。完成后可收下小物。用「心愿」记录和补记，用「小天地」查看收下的小物，或从「收藏的仪式」重新打开喜欢的场景。「我的」提供声音、轻触反馈和减少动效设置。",
    sceneSharing: '以下说明适用于可以分享场景图片或公开场景链接的版本。',
    textSharing: '在仅支持文字分享的版本中，你可以选择通过系统分享或复制仪式文字。接收应用及其服务按各自政策处理收到的内容。',
    earlierStorage: '在提供资源缓存设置的版本中，清理缓存会移除已下载的场景资源，心愿记录会保留。',
    internalFeedback: '以下说明仅适用于启用了应用内内测反馈工具的版本。',
    earlierOffline: '较早的版本可离线使用随安装包提供的基础内容。有资源缓存设置的版本可在“我的”中管理缓存。',
  },
  'zh-Hant': {
    effectiveDate: '生效日期',
    developer: '開發者',
    contactTitle: '聯絡開發者',
    contact: '如有隱私或使用上的問題，請寄信至 {email}。為了查明問題，可附上 App 版本、裝置型號、系統版本和重現步驟。請勿寄送無關的敏感個人資料。',
    bundled: '以下說明適用於所有儀式均隨安裝套件提供的版本。',
    internalUpdates: "內測版可在「我的」手動檢查並下載測試更新。此操作需要連線及有效的測試邀請碼。更新服務會處理所需的連線、相容性及授權資訊。檢查及下載更新不會上傳心願文字。",
    supportIntro: "在「今日」開啟當天的互動場景，完成後可收下小物。在「心願」記錄或補記，在「小天地」查看收下的小物，或從「收藏的儀式」重新開啟喜歡的場景。「我的」提供聲音、觸覺回饋及減少動態效果的設定。",
    sceneSharing: '以下說明適用於可分享場景圖片或公開場景連結的版本。',
    textSharing: '在僅支援文字分享的版本中，你可以選擇透過系統分享或複製儀式文字。接收的 App 及其服務會依照各自的政策處理收到的內容。',
    earlierStorage: '在提供資源快取設定的版本中，清除快取會移除已下載的場景資源，心願記錄會保留。',
    internalFeedback: '以下說明僅適用於已啟用 App 內部測試意見回饋工具的版本。',
    earlierOffline: '較早的版本可離線使用隨安裝套件提供的基本內容。提供資源快取設定的版本可在「我的」中管理快取。',
  },
  en: {
    effectiveDate: 'Effective date',
    developer: 'Developer',
    contactTitle: 'Contact the developer',
    contact: 'For privacy or support questions, email {email}. To help identify a problem, include the app version, device model, operating system version and steps to reproduce it. Please avoid sending unrelated sensitive personal information.',
    bundled: 'The following applies to versions that include every ritual in the app installation.',
    internalUpdates: "In the internal test build, you can manually check for and download test updates from Me. This requires an internet connection and a valid test invitation code. The update service processes information needed to connect, check compatibility, and authorize the request. Checking for or downloading updates does not upload wish text.",
    supportIntro: "Open the day’s scene in Today and collect a keepsake when you finish. Use Wishes to write and update your wishes. Find your keepsakes in Little World and reopen rituals you’ve saved from Favorite rituals. In Me, you can adjust sound, haptics, and reduced motion.",
    sceneSharing: 'The following applies to versions that can share scene images or public scene links.',
    textSharing: 'In versions that support text sharing only, you can choose to share or copy ritual text using system controls. Recipient apps and their services handle the content under their own policies.',
    earlierStorage: 'In versions with a resource cache setting, clearing the cache removes downloaded scene resources and retains your wish records.',
    internalFeedback: 'The following applies only to builds with the in-app internal testing feedback tool enabled.',
    earlierOffline: 'Earlier builds include basic content for offline use. In builds with a resource cache setting, you can manage it in Me.',
  },
  ja: {
    effectiveDate: '発効日',
    developer: '開発者',
    contactTitle: '開発者へのお問い合わせ',
    contact: 'プライバシーやアプリの使い方に関するお問い合わせは、{email} までメールでご連絡ください。問題の確認に役立つよう、アプリのバージョン、端末の機種、OS のバージョン、再現手順をお知らせください。問題に関係のない機微な個人情報は送らないでください。',
    bundled: '以下の説明は、すべての儀式がアプリに同梱されているバージョンに適用されます。',
    internalUpdates: "内部テスト版では、設定画面からテスト用アップデートを手動で確認し、ダウンロードできます。インターネット接続と有効なテスト招待コードが必要です。更新サービスは接続、互換性の確認、認証に必要な情報を処理します。この操作で願いの文章が送信されることはありません。",
    supportIntro: "「今日」からその日のシーンを開き、体験を終えたら記念品を受け取れます。「願い」では記録や追記ができます。記念品は「小さな世界」で確認でき、気に入った体験は「コレクションした儀式」からもう一度開けます。設定では音、触覚フィードバック、動きの軽減を調整できます。",
    sceneSharing: '以下の説明は、シーン画像や公開シーンのリンクを共有できるバージョンに適用されます。',
    textSharing: 'テキスト共有のみに対応するバージョンでは、システム機能で儀式のテキストを共有またはコピーできます。受信側のアプリやサービスは、それぞれのポリシーに従って受け取った内容を処理します。',
    earlierStorage: 'リソースのキャッシュ設定があるバージョンでは、キャッシュを消去するとダウンロードしたシーンのリソースが削除され、願いの記録は残ります。',
    internalFeedback: '以下の説明は、アプリ内の内部テスト用フィードバック機能を有効にしたビルドにのみ適用されます。',
    earlierOffline: '以前のビルドでは、同梱された基本コンテンツをオフラインで利用できます。リソースのキャッシュ設定がある場合は、アプリの設定から管理できます。',
  },
  ko: {
    effectiveDate: '시행일',
    developer: '개발자',
    contactTitle: '개발자에게 문의하기',
    contact: '개인정보나 앱 사용에 관한 문의는 이메일({email})로 보내 주세요. 문제 확인에 도움이 되도록 앱 버전, 기기 모델, 운영체제 버전, 문제가 발생한 단계를 알려 주세요. 문제와 관련 없는 민감한 개인정보는 보내지 말아 주세요.',
    bundled: '다음 설명은 모든 의식이 앱에 포함된 버전에 적용됩니다.',
    internalUpdates: "내부 테스트 버전의 설정 화면에서 테스트 업데이트를 직접 확인하고 다운로드할 수 있습니다. 인터넷 연결과 유효한 테스트 초대 코드가 필요합니다. 업데이트 서비스는 연결, 호환성 확인, 인증에 필요한 정보를 처리합니다. 업데이트를 확인하거나 다운로드할 때 소원 내용은 전송되지 않습니다.",
    supportIntro: "‘오늘’에서 그날의 장면을 열어 완료한 뒤 기념품을 받을 수 있어요. ‘소원’에서 소원과 메모를 기록하고, ‘나만의 공간’에서 받은 기념품을 확인해 보세요. ‘소장한 의식’에서 마음에 드는 의식을 다시 열 수 있어요. 설정에서는 소리, 진동, 동작 줄이기를 조절할 수 있어요.",
    sceneSharing: '다음 설명은 장면 이미지나 공개 장면 링크를 공유할 수 있는 버전에 적용됩니다.',
    textSharing: '텍스트 공유만 지원하는 버전에서는 시스템 기능으로 의식의 텍스트를 공유하거나 복사할 수 있습니다. 수신 앱과 그 서비스는 각자의 정책에 따라 받은 콘텐츠를 처리합니다.',
    earlierStorage: '리소스 캐시 설정이 있는 버전에서 캐시를 지우면 내려받은 장면 리소스가 삭제되며 소원 기록은 유지됩니다.',
    internalFeedback: '다음 설명은 앱 내 내부 테스트용 의견 보내기 기능이 활성화된 빌드에만 적용됩니다.',
    earlierOffline: '이전 빌드에서는 앱에 포함된 기본 콘텐츠를 오프라인에서 사용할 수 있습니다. 리소스 캐시 설정이 있는 버전에서는 앱 설정에서 캐시를 관리할 수 있습니다.',
  },
  es: {
    effectiveDate: 'Fecha de entrada en vigor',
    developer: 'Desarrollador',
    contactTitle: 'Contactar con el desarrollador',
    contact: 'Si tienes preguntas sobre la privacidad o el uso de la app, escribe a {email}. Para ayudar a identificar el problema, indica la versión de la app, el modelo del dispositivo, la versión del sistema operativo y los pasos para reproducirlo. Evita enviar datos personales sensibles que no tengan relación con el problema.',
    bundled: 'Lo siguiente se aplica a las versiones que incluyen todos los rituales en la instalación de la app.',
    internalUpdates: "En la versión de prueba interna, puedes buscar y descargar manualmente las actualizaciones de prueba desde los ajustes. Necesitas conexión a Internet y un código de invitación válido. El servicio trata la información necesaria para la conexión, la compatibilidad y la autorización. Estas operaciones no envían el texto de tus deseos.",
    supportIntro: "Abre la escena del día en «Hoy» y recoge un recuerdo al terminar. En «Deseos» puedes anotar y actualizar tus deseos. Consulta los objetos recogidos en «Pequeño Mundo» y vuelve a tus escenas preferidas desde «Rituales favoritos». En los ajustes puedes cambiar el sonido, la vibración y la reducción de movimiento.",
    sceneSharing: 'Lo siguiente se aplica a las versiones que permiten compartir imágenes de escenas o enlaces a escenas públicas.',
    textSharing: 'En las versiones que solo permiten compartir texto, puedes compartir o copiar el texto de un ritual mediante los controles del sistema. Las apps receptoras y sus servicios tratan el contenido de acuerdo con sus propias políticas.',
    earlierStorage: 'En las versiones con ajustes de caché, borrar la caché elimina los recursos de escenas descargados y conserva tus registros de deseos.',
    internalFeedback: 'Lo siguiente solo se aplica a las compilaciones que tienen activada la herramienta de comentarios para pruebas internas dentro de la app.',
    earlierOffline: 'Las compilaciones anteriores incluyen contenido básico para usar sin conexión. Si la versión tiene ajustes de caché, puedes gestionarla desde los ajustes de la app.',
  },
  pt: {
    supportTitle: 'Suporte técnico',
    effectiveDate: 'Data de entrada em vigor',
    developer: 'Desenvolvedor',
    contactTitle: 'Fale com o desenvolvedor',
    contact: 'Se você tiver dúvidas sobre privacidade ou sobre o uso do app, envie um e-mail para {email}. Para ajudar a identificar o problema, informe a versão do app, o modelo do dispositivo, a versão do sistema operacional e as etapas para reproduzir o problema. Evite enviar dados pessoais sensíveis sem relação com o problema.',
    bundled: 'As informações a seguir se aplicam às versões que incluem todos os rituais na instalação do app.',
    internalUpdates: "Na versão de teste interno, você pode verificar e baixar manualmente as atualizações de teste nas configurações. É preciso ter conexão com a internet e um código de convite válido. O serviço de atualização processa as informações necessárias para conexão, compatibilidade e autorização. Essas operações não enviam o texto dos seus desejos.",
    supportIntro: "Abra a cena do dia em «Hoje» e recolha uma lembrança ao terminar. Em «Desejos», você pode registrar e complementar seus desejos. Veja os objetos guardados no «Pequeno Mundo» e volte às cenas que salvou em «Rituais favoritos». Nos ajustes, você pode mudar o som, a vibração e a redução de movimento.",
    sceneSharing: 'As informações a seguir se aplicam às versões que permitem compartilhar imagens de cenas ou links para cenas públicas.',
    textSharing: 'Nas versões que só permitem compartilhar texto, você pode usar os controles do sistema para compartilhar ou copiar o texto de um ritual. Os apps destinatários e seus serviços tratam o conteúdo de acordo com as próprias políticas.',
    earlierStorage: 'Nas versões com configurações de cache de recursos, limpar o cache remove os recursos das cenas baixadas e mantém seus registros de desejos.',
    internalFeedback: 'As informações a seguir se aplicam apenas às compilações com a ferramenta de feedback para testes internos ativada no app.',
    earlierOffline: 'As compilações anteriores incluem conteúdo básico para uso offline. Se a versão tiver configurações de cache de recursos, você pode gerenciar o cache nas configurações do app.',
  },
  fr: {
    privacyTitle: 'Politique de confidentialité',
    effectiveDate: 'Date d’entrée en vigueur',
    developer: 'Développeur',
    contactTitle: 'Contacter le développeur',
    contact: 'Pour toute question sur la confidentialité ou l’utilisation de l’app, écrivez à {email}. Pour faciliter l’identification du problème, indiquez la version de l’app, le modèle de votre appareil, la version du système d’exploitation et les étapes pour reproduire le problème. Évitez d’envoyer des données personnelles sensibles sans rapport avec la question.',
    bundled: 'Ce qui suit concerne les versions qui incluent tous les rituels dans l’installation de l’app.',
    internalUpdates: "Dans la version de test interne, vous pouvez rechercher et télécharger manuellement les mises à jour de test depuis les réglages. Une connexion Internet et un code d’invitation valide sont nécessaires. Le service de mise à jour traite les informations nécessaires à la connexion, à la compatibilité et à l’autorisation. Le texte de vos vœux n’est pas envoyé lors de ces opérations.",
    supportIntro: "Ouvrez la scène du jour dans « Aujourd’hui » et récupérez un souvenir à la fin. Dans « Vœux », vous pouvez noter vos vœux et les compléter. Retrouvez vos objets dans « Petit Monde » et rouvrez vos scènes préférées depuis « Rituels favoris ». Les réglages permettent d’ajuster le son, les vibrations et les animations.",
    sceneSharing: 'Ce qui suit concerne les versions qui permettent de partager des images de scènes ou des liens vers des scènes publiques.',
    textSharing: 'Dans les versions qui permettent uniquement de partager du texte, vous pouvez partager ou copier le texte d’un rituel à l’aide des commandes du système. Les apps destinataires et leurs services traitent le contenu selon leurs propres politiques.',
    earlierStorage: 'Sur les versions avec des réglages de cache, vider le cache supprime les ressources de scènes téléchargées et conserve vos vœux enregistrés.',
    internalFeedback: 'Ce qui suit concerne uniquement les versions dans lesquelles l’outil intégré de retours pour les tests internes est activé.',
    earlierOffline: 'Les versions antérieures incluent du contenu de base utilisable hors ligne. Si des réglages de cache sont proposés, vous pouvez gérer le cache dans les réglages de l’app.',
  },
};

const root = new URL('../', import.meta.url);
const directory = new URL('store/notion/', root);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const [release, notion, source] = await Promise.all([
  readJson('store/ios/release-settings.json'),
  readJson('store/notion/pages.json'),
  readJson('packages/i18n/src/app-source.json'),
]);

if (release.appId !== '6821271597' || release.bundleIdentifier !== 'com.helio.cyberbless' ||
    notion.appId !== release.appId || notion.bundleIdentifier !== release.bundleIdentifier) {
  throw Error('Own application identity mismatch');
}
if (!supportEmail || !notion.publisher || !release.copyright) {
  throw Error('Confirm the public support email, developer name and copyright before preparing Notion pages');
}

// Public pages include version-specific notes and their own navigation instructions.
const publicParagraphs = {
  'app.legal-content.e308ed8727': (copy, paragraph) => [copy.bundled, paragraph],
  'app.legal-content.e89d2ed9ee': (copy, paragraph) => [copy.sceneSharing, paragraph, copy.textSharing],
  'app.legal-content.aa3fa15ae0': (copy, paragraph) => [paragraph, copy.earlierStorage],
  'app.test-feedback.9554da8178': (copy, paragraph) => [copy.internalFeedback, paragraph, copy.internalUpdates],
  'app.legal-content.e4ae3af5a3': (copy) => [copy.supportIntro],
  'app.legal-content.29183a7ab7': (copy, paragraph) => [copy.bundled, paragraph, copy.earlierOffline],
};

const documents = [
  { kind: 'privacy', title: '隐私政策', sections: privacySections },
  { kind: 'support', title: '技术支持', sections: supportSections },
];
const emailLink = `[${supportEmail}](mailto:${supportEmail})`;
const files = new Map();

for (const locale of SUPPORTED_LOCALES) {
  const copy = pageCopy[locale];
  if (!copy) throw Error(`Missing public Notion copy for ${locale}`);
  const catalogDirectory = `packages/i18n/src/catalogs/${locale}`;
  const [catalog, native] = await Promise.all([
    readJson(`${catalogDirectory}/app.json`),
    readJson(`${catalogDirectory}/native.json`),
  ]);
  const appName = native['native.app.name'];
  if (!appName?.trim()) throw Error(`Missing app name for ${locale}`);
  const translate = (text) => {
    const translated = catalog[source[text]];
    if (typeof translated !== 'string' || !translated.trim()) {
      throw Error(`Missing Notion legal translation for ${locale}: ${text}`);
    }
    return translated;
  };
  const colon = ['zh-Hans', 'zh-Hant', 'ja'].includes(locale) ? '：' : locale === 'fr' ? ' : ' : ': ';
  const emailLabel = locale === 'pt' ? 'E-mail de contato:' : translate('联系邮箱：');
  const emailSpace = emailLabel.endsWith('：') ? '' : ' ';

  for (const { kind, title, sections } of documents) {
    const pageTitle = copy[`${kind}Title`] ?? translate(title);
    const paragraphs = sections.flatMap(({ title, paragraphs }) => [
      `## ${translate(title)}`,
      ...paragraphs.flatMap((text) => {
        const id = source[text];
        let translated = translate(text);
        if (id === 'app.legal-content.a91df627c1') {
          translated = translated.replace(translate('一日一愿'), appName);
        }
        const addContext = publicParagraphs[id];
        return addContext ? addContext(copy, translated) : [translated];
      }),
    ]);
    files.set(`${kind}.${locale}.md`, [
      `# ${appName} · ${pageTitle}`,
      `${copy.effectiveDate}${colon}${legalEffectiveDate}`,
      `${copy.developer}${colon}${notion.publisher}`,
      `${emailLabel}${emailSpace}${emailLink}`,
      ...paragraphs,
      `## ${copy.contactTitle}`,
      copy.contact.replace('{email}', emailLink),
      release.copyright,
    ].join('\n\n') + '\n');
  }
}

const check = process.argv.includes('--check');
if (!check) await mkdir(directory, { recursive: true });
for (const [filename, content] of files) {
  const url = new URL(filename, directory);
  if (check) {
    if (await readFile(url, 'utf8') !== content) throw Error(`Generated Notion source drift: ${filename}`);
  } else {
    await writeFile(url, content);
  }
}
console.log(`${check ? 'Checked' : 'Prepared'} ${files.size} Notion privacy and support page sources.`);
