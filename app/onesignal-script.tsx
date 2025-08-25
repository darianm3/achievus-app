import Script from 'next/script';

export function OneSignalScript() {
  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
  
  // Don't load if no app ID configured
  if (!appId || appId === 'your_onesignal_app_id_here') {
    return null;
  }

  return (
    <>
      <Script
        src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js"
        strategy="afterInteractive"
      />
      <Script
        id="onesignal-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.OneSignalDeferred = window.OneSignalDeferred || [];
            OneSignalDeferred.push(async function(OneSignal) {
              await OneSignal.init({
                appId: "${appId}",
                notifyButton: {
                  enable: false
                },
                allowLocalhostAsSecureOrigin: true,
                serviceWorkerParam: {
                  scope: "/",
                  path: "/OneSignalSDKWorker.js"
                }
              });
            });
          `,
        }}
      />
    </>
  );
}