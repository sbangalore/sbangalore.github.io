---
layout: page
title: Engineering
seo_title: Sean Bangalore | Enterprise Inference Products at Baseten
description: Sean Bangalore’s engineering work at Baseten, Apple, Amazon, and Octomil spans enterprise inference, ML serving, and on-device deployments.
permalink: /engineering/
---

I lead customer-facing inference engineering at Baseten. My work spans enterprise deployments, production ML serving, and getting models onto devices.

[Companies and ventures]({{ '/companies/' | relative_url }})

## Enterprise inference at Baseten {#enterprise-inference}

I work with customer teams to define what their workloads need in production and bring those requirements into the product roadmap.

- **Safer model deployments.** I turned deployment concerns into a roadmap initiative and led the rollout of controls for prioritizing deployments.
- **Enterprise evaluations.** I led a customer trial for a media processing workload, improved GPU throughput, and checked output quality against the customer’s acceptance tests.
- **Product feedback and customer guidance.** I reviewed recurring feature requests with product teams and helped account teams explain model selection and where customer data is processed.

In my independent research, I look at [what GPU rental prices tell buyers about available capacity]({{ '/markets/research/why-gpus-are-difficult-to-financialize/' | relative_url }}).

## Caching model outputs at scale

At Apple, I designed multi-region model-output caching with cascading invalidation. My [public résumé]({{ '/Sean_Bangalore_Resume.pdf' | relative_url }}) reports 40% fewer GPU inference requests and more than $10 million in estimated annual infrastructure savings from caching and serving optimization.

[Read the engineering case study]({{ '/engineering/ml-output-caching/' | relative_url }})

## ML serving and query understanding {#ml-serving}

I was the technical owner of the ML serving orchestration layer at Apple. I defined latency and reliability standards and led the roadmap from pilot to production. I worked with internal product teams to simplify model integration and led the development of self-service tools to benchmark, profile, and certify models before launch.

I designed a real-time query understanding system and led its launch across teams. It combined streaming inference, batch processing, and an online feature store, and served more than seven million queries per day at under 55 ms as reported in my résumé.

## Developer and advertiser tools at Amazon {#developer-tools}

I built a public API and automated setup so developers could launch hosted voice applications without provisioning their own infrastructure. I also coordinated the launch of bidding recommendations that helped advertisers choose bid limits.

## On-device model deployment {#on-device}

I founded Octomil and built its inference SDKs, fleet orchestration server, and CLI. Octomil packages models for multiple runtimes and supports device-cohort releases, holds, rollback, and cloud fallback when a device cannot run a workload.

[Octomil developer documentation](https://docs.octomil.com/) · [Public repositories](https://github.com/octomil)
