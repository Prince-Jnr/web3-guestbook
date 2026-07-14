import { useEns, shortenAddress } from "./useEns";

export default function AuthorTag({ address }) {
  const ens = useEns(address);

  return (
    <span className="inline-flex items-center gap-2">
      {ens?.avatar && (
        <img src={ens.avatar} alt="" className="w-5 h-5 rounded-full" />
      )}
      <span className="font-medium text-inherit">
        {ens?.name || shortenAddress(address)}
      </span>
    </span>
  );
}
