import { runAgent } from "../agent/run_agent";

const input = process.argv.slice(2).join(" ");
if (input.trim() === "") {
    console.error("Please provide input for the agent.");
    process.exit(1);
}

async function main() {
try {
const response = await runAgent(input);

if (!response) {
    console.error("No response received from the agent.");
    process.exit(1);
}
console.log(JSON.stringify(response, null, 2));

}catch (error) {
    console.error("An error occurred while running the agent:", error);
    process.exit(1);
}
}


main();