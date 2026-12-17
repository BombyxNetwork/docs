import type { Language } from '../lib/i18n';
import { otherSite, sites } from '../lib/sites';
import { localized } from '../lib/catalog';
import { Icon } from '../icon';

export function SiteCard({ language }: { language: Language }) {
  const zh = language === 'zh';
  const dev = otherSite === 'developers';
  return <a className="site-card" href={sites[otherSite] + localized('/', language)}>
    <Icon name={dev ? 'code' : 'files'} size={24}/>
    <span><strong>{dev ? 'Developers' : 'Docs'} ↗</strong>
      {dev ? (zh ? '编写智能合约，使用 SDK 或查询 API。' : 'Write smart contracts, use the SDKs and explore the APIs.')
        : (zh ? '使用钱包、购买或提供 AI 服务、运行节点。' : 'Use a wallet, buy or provide AI services and run a node.')}
    </span>
  </a>;
}
