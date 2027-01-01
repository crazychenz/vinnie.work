---
title: Agent Sandboxing
slug: docs/KnowledgeQuery/agent-sandboxing
sidebar:
  order: 4
---

## Sandbox via Rules in AGENTS.md (Sandboxing with a finger)

This is like telling your kid to not push a button. It's plainly naive.

## Sandbox via Container (Sandboxing with beer goggles)

Containers are _something_, but they add complexity that can be overlooked. I believe that a container is a decent layer when implementing a defense in depth, but its negated by anyone who doesn't know why or the actual attack surface of a linux namespace, cgroup, or other kernel configuration weakness.

## Sandbox via User (Sandboxing with access controls)

The absolute minimal entrypoint for (reasonable) sandboxing an AI agent is to give it its own local system user (e.g. `agent@localhost`). The agent user is given typical unprivileged user access (i.e. no sudo and no privileged ssh keys). Now that the agent is limited to the confines of a user, we're dealing with the first layer of a legitimate sandbox. It also clearly shows what an agent does different from your user in audits, traces, and logs.

With a unique system user for the agent, containers are no longer considered a security boundary but a way to enable an unprivileged user to accomplish things as if they had root or elevated access without ever having the actual ability (via a rootless container). This requires /etc/subuid and /etc/subgid to be configured and several other container dependencies.

One thing I personally do here is never give the agent the ability to push git repositories. They can commit, tag, and do whatever locally, but my user is the only one with the SSH key to push.

## Sandbox via Hypervisor (Sandboxing with hardware)

A hypervisor is the next level up from a plain user restriction. The hypervisor can often be run as the agent user with slightly more privilege, but it doesn't add much value since the actual security boundary is enforced by the hardware, the hypervisor, and the guest kernel. In other words, if you don't have the requirement, running a VM as your normal user is fine as long as the guest OS user is not the same.

## Sandbox via Dedicated System (Sandboxing for VM deployment)

Throw away compute or a spare laptop/desktop dedicated for agent use is a nice to have. It allows development of processes that require access to hardware such as VM deployment processes or firmware analysis and development. I still highly recommend locking down the agent's abilities, especially its ability to modify kernel configuration. For example, no LAN or VPN access unless its by design (i.e. internet and/or model access only) and not changes to boot sequence, firewalls, MAC/DAC controls, or hardware it has no business touching. Acceptable interfaces include UART ports and character devices, debug (JTAG) ports and character devices, and USB ports and character devices.

You must take great care to not reuse ssh keys and any ssh key that is used can't be used as an way to gain unintended privilege escalation. There is a high risk of this when using multiple machines because ssh is the most common way to connect between machines (other than perhaps VNC or RDP).

## Sandbox via Emulator (Sandboxing In Overbearing Environments)

Much slower, but much more secure. This combines the idea of guest kernel isolation with user privileges. Not recommended for typical use, but available for limited environments with clueless or overbearing management.

## Sandbox via VM+MCP+VPN+MitM (Sandboxing Malware)

The most extreme sandboxing technique is to launch the agent in a special virtual configuration:

- Enclosure VM:
  - Limited network via VPN that is MitM-ed. (Traffic that can not be decrypted is rejected.)
  - Only user access is via virtiofs or 9p file share access.
  - Enclosure VM can only accomplish tasks configured into the VM.
  - All network traffic is monitored as decrypted traffic.
  - (Optionally) Run VM as a user without KVM or hypervisor (emulator mode).

- Agent VM:
  - The agent is only given access to required files (via SELinux/MAC).
  - Agent is forbidden from running any local commands.
  - All agent commands must go through MCP.
  - All agent model calls are MitM-ed.
  - Agent model calls use fake token and token changed on the fly. (Agent has no model auth token.)
  - All network traffic is monitored as decrypted traffic.
  - (Optionally) Run VM as a user without KVM or hypervisor (emulator mode).

- Wireguard Bridge
  - All network traffic leaving the VMs gets tied into a wireguard stream that is captured (decrypted) by MitM proxy.

This configuration is sufficient for a malicious or untrusted agent or malware. It protects you from:

- Backdoor attacks (risking confidentiality)
- Malicious agents (risking compute and confidentiality)
- Vulnerable Agents (risking model authentication)
- Hidden Behaviors (decrypted traffic monitoring)
- Kernel Hacks (as long as hypervisor attack surface is limited)

Things you still must remain vigilant about:

- Malicious Agent Output - You can always run output without review and it can do harm. At a minimum, always run a trusted model review over the output for malicious behaviors. Note: Running any outputs within the enclosure VM is OK.
