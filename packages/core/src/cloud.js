// LinkScope Core — 34+ Cloud / CDN / Hosting Fingerprint Engine (String + Offline ASN)

export const CLOUD_PROVIDER_LINKS = Object.freeze({
    'Cloudflare': 'https://www.cloudflare.com/',
    'DigitalOcean': 'https://www.digitalocean.com/',
    'Vultr': 'https://www.vultr.com/',
    'Hetzner': 'https://www.hetzner.com/cloud',
    'Akamai': 'https://www.akamai.com/',
    'Linode': 'https://www.linode.com/',
    'OVHcloud': 'https://www.ovhcloud.com/',
    'AWS': 'https://aws.amazon.com/',
    'Google Cloud': 'https://cloud.google.com/',
    'Azure': 'https://azure.microsoft.com/',
    'Fastly': 'https://www.fastly.com/',
    'Vercel': 'https://vercel.com/',
    'Netlify': 'https://www.netlify.com/',
    'GitHub': 'https://pages.github.com/',
    'Oracle': 'https://www.oracle.com/cloud/',
    'Alibaba': 'https://www.alibabacloud.com/',
    'Tencent': 'https://www.tencentcloud.com/',
    'HiNet': 'https://www.hinet.net/',
    'Hostinger': 'https://www.hostinger.com/',
    'Cloudways': 'https://www.cloudways.com/',
    'Bandwagon': 'https://bandwagonhost.com/',
    'RackNerd': 'https://www.racknerd.com/',
    'Contabo': 'https://contabo.com/',
    'Kamatera': 'https://www.kamatera.com/',
    'UpCloud': 'https://upcloud.com/',
    'Scaleway': 'https://www.scaleway.com/',
    'Render': 'https://render.com/',
    'Fly.io': 'https://fly.io/',
    'Railway': 'https://railway.app/',
    'Supabase': 'https://supabase.com/',
    'Sakura': 'https://cloud.sakura.ad.jp/',
    'ConoHa': 'https://www.conoha.jp/',
    'GoDaddy': 'https://www.godaddy.com/',
    'Namecheap': 'https://www.namecheap.com/'
});

// Direct ASN -> Cloud Provider instant map (0ms offline detection directly from BGP ASN)
export const ASN_CLOUD_MAP = Object.freeze({
    13335: { name: 'Cloudflare', icon: '🟧' },
    209242: { name: 'Cloudflare', icon: '🟧' },
    16509: { name: 'AWS', icon: '🟨' },
    14618: { name: 'AWS', icon: '🟨' },
    38895: { name: 'AWS', icon: '🟨' },
    15169: { name: 'Google Cloud', icon: '🟦' },
    396982: { name: 'Google Cloud', icon: '🟦' },
    19527: { name: 'Google Cloud', icon: '🟦' },
    8075: { name: 'Azure', icon: '🔷' },
    8068: { name: 'Azure', icon: '🔷' },
    63949: { name: 'Linode', icon: '🟢' },
    20940: { name: 'Akamai', icon: '🌐' },
    16625: { name: 'Akamai', icon: '🌐' },
    35994: { name: 'Akamai', icon: '🌐' },
    54113: { name: 'Fastly', icon: '⚡' },
    36459: { name: 'GitHub', icon: '🐙' },
    14061: { name: 'DigitalOcean', icon: '🌊' },
    24940: { name: 'Hetzner', icon: '🛡️' },
    213230: { name: 'Hetzner', icon: '🛡️' },
    16276: { name: 'OVHcloud', icon: '☁️' },
    20473: { name: 'Vultr', icon: '🦅' },
    47583: { name: 'Hostinger', icon: '🟣' },
    51167: { name: 'Contabo', icon: '🟦' },
    141995: { name: 'Contabo', icon: '🟦' },
    202053: { name: 'UpCloud', icon: '🟣' },
    12876: { name: 'Scaleway', icon: '🟣' },
    40509: { name: 'Fly.io', icon: '🎈' },
    9370: { name: 'Sakura', icon: '🌸' },
    9371: { name: 'Sakura', icon: '🌸' },
    7506: { name: 'ConoHa', icon: '🪽' },
    26496: { name: 'GoDaddy', icon: '🟢' },
    22612: { name: 'Namecheap', icon: '🟠' },
    31898: { name: 'Oracle', icon: '🔴' },
    45102: { name: 'Alibaba', icon: '🟠' },
    37963: { name: 'Alibaba', icon: '🟠' },
    132203: { name: 'Tencent', icon: '🐧' },
    45090: { name: 'Tencent', icon: '🐧' },
    3462: { name: 'HiNet', icon: '📡' }
});

export function detectCloudProvider(isp, org = '', cname = '', domain = '', asn = 0) {
    const text = `${isp || ''} ${org || ''} ${cname || ''} ${domain || ''}`.toLowerCase();
    if (text.includes('cloudflare')) return { name: 'Cloudflare', icon: '🟧' };
    if (text.includes('cloudfront') || text.includes('amazon') || text.includes('aws')) return { name: 'AWS', icon: '🟨' };
    if (text.includes('google') || text.includes('1e100')) return { name: 'Google Cloud', icon: '🟦' };
    if (text.includes('microsoft') || text.includes('azure') || text.includes('msedge')) return { name: 'Azure', icon: '🔷' };
    if (text.includes('linode')) return { name: 'Linode', icon: '🟢' };
    if (text.includes('akamai')) return { name: 'Akamai', icon: '🌐' };
    if (text.includes('fastly')) return { name: 'Fastly', icon: '⚡' };
    if (text.includes('vercel')) return { name: 'Vercel', icon: '▲' };
    if (text.includes('netlify')) return { name: 'Netlify', icon: '💠' };
    if (text.includes('github')) return { name: 'GitHub', icon: '🐙' };
    if (text.includes('digitalocean')) return { name: 'DigitalOcean', icon: '🌊' };
    if (text.includes('hetzner')) return { name: 'Hetzner', icon: '🛡️' };
    if (text.includes('ovh')) return { name: 'OVHcloud', icon: '☁️' };
    if (text.includes('vultr') || text.includes('choopa') || text.includes('constant company')) return { name: 'Vultr', icon: '🦅' };
    if (text.includes('hostinger')) return { name: 'Hostinger', icon: '🟣' };
    if (text.includes('cloudways')) return { name: 'Cloudways', icon: '🚀' };
    if (text.includes('it7.net') || text.includes('bandwagon')) return { name: 'Bandwagon', icon: '📦' };
    if (text.includes('racknerd')) return { name: 'RackNerd', icon: '🖥️' };
    if (text.includes('contabo')) return { name: 'Contabo', icon: '🟦' };
    if (text.includes('kamatera')) return { name: 'Kamatera', icon: '🌩️' };
    if (text.includes('upcloud')) return { name: 'UpCloud', icon: '🟣' };
    if (text.includes('scaleway') || text.includes('online s.a.s')) return { name: 'Scaleway', icon: '🟣' };
    if (text.includes('render.com') || text.includes('onrender') || text.includes('render services')) return { name: 'Render', icon: '🟩' };
    if (text.includes('fly.io') || text.includes('fly.dev')) return { name: 'Fly.io', icon: '🎈' };
    if (text.includes('railway')) return { name: 'Railway', icon: '🛤️' };
    if (text.includes('supabase')) return { name: 'Supabase', icon: '⚡' };
    if (text.includes('sakura')) return { name: 'Sakura', icon: '🌸' };
    if (text.includes('conoha') || text.includes('gmo internet')) return { name: 'ConoHa', icon: '🪽' };
    if (text.includes('godaddy') || text.includes('secureserver')) return { name: 'GoDaddy', icon: '🟢' };
    if (text.includes('namecheap') || text.includes('registrar-servers')) return { name: 'Namecheap', icon: '🟠' };
    if (text.includes('oracle')) return { name: 'Oracle', icon: '🔴' };
    if (text.includes('alibaba') || text.includes('aliyun')) return { name: 'Alibaba', icon: '🟠' };
    if (text.includes('tencent')) return { name: 'Tencent', icon: '🐧' };
    if (text.includes('hinet') || text.includes('chunghwa')) return { name: 'HiNet', icon: '📡' };

    const asnNum = typeof asn === 'number'
        ? asn
        : Number(String(asn || '').replace(/^AS/i, ''));
    if (asnNum && ASN_CLOUD_MAP[asnNum]) {
        return { ...ASN_CLOUD_MAP[asnNum] };
    }
    return null;
}
