import solc from 'solc'
import { readFileSync, writeFileSync } from 'fs'
const input = { language: 'Solidity', sources: { 'EquityWars.sol': { content: readFileSync('contracts/EquityWars.sol', 'utf8') } },
  settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'cancun', viaIR: true, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } }
const out = JSON.parse(solc.compile(JSON.stringify(input)))
for (const e of out.errors ?? []) console.log(e.formattedMessage)
if (out.errors?.some((e: any) => e.severity === 'error')) process.exit(1)
const c = out.contracts['EquityWars.sol'].EquityWars
writeFileSync('contracts/EquityWars.json', JSON.stringify({ abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }))
console.log('compiled', c.evm.bytecode.object.length / 2, 'bytes')
