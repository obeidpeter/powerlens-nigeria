"""Pages that keep working without a connection once a reader has opened or saved them.

One list serves the offline manifest, the status line on each page and the tools directory.
"""
OFFLINE_TOOLS = (
    'complaint-record', 'receipt-check', 'shared-meter', 'before-you-rent', 'solar-quotes',
    'service-window', 'market-power-options', 'cost-per-sale', 'supply-diary', 'estimated-bill',
    'feeder-finder', 'get-a-meter', 'household-power', 'disconnection-check', 'meter-trouble',
    'my-records', 'money-flow', 'tools',
)
# Every page names the app manifest and the home-screen icon, so a phone can install the tools from any of them.
APP_LINKS = '<link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/assets/app/apple-touch-icon.png">'
