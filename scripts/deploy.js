const hre = require("hardhat");

async function main() {
  console.log(`Deploying Guestbook to network: ${hre.network.name}`);

  const Guestbook = await hre.ethers.getContractFactory("Guestbook");
  const guestbook = await Guestbook.deploy();
  await guestbook.waitForDeployment();

  const address = await guestbook.getAddress();
  console.log(`Guestbook deployed to: ${address}`);
  console.log(`Network: ${hre.network.name} (chainId: ${hre.network.config.chainId})`);
  console.log(`\nAdd this to your frontend config:`);
  console.log(`${hre.network.name}: "${address}"`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
