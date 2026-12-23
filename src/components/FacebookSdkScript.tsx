"use client";

import Script from "next/script";

export function FacebookSdkScript() {
  const appId = process.env.NEXT_PUBLIC_META_APP_ID?.trim();
  const apiVersion = process.env.NEXT_PUBLIC_META_API_VERSION?.trim() || "v22.0";

  if (!appId) return null;

  return (
    <>
      <Script id="facebook-jssdk-init" strategy="afterInteractive">
        {`
          window.fbAsyncInit = function() {
            FB.init({
              appId      : ${JSON.stringify(appId)},
              cookie     : true,
              xfbml      : true,
              version    : ${JSON.stringify(apiVersion)}
            });
            FB.AppEvents.logPageView();
          };
        `}
      </Script>
      <Script
        id="facebook-jssdk"
        src="https://connect.facebook.net/en_US/sdk.js"
        strategy="afterInteractive"
        async
        defer
        crossOrigin="anonymous"
      />
    </>
  );
}
