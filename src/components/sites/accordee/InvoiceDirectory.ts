"use client";

import { useMemo } from "react";
import { useCustomers } from "./customer-model";
import { useLocalRecord } from "./DiscoveryShared";
import type { Sale } from "./sales-model";
import {
  customerById,
  financeCustomers,
  financeContracts,
  newInvoice,
  type InvoiceTemplate,
} from "./FinanceModel";

export function useInvoiceDirectory() {
  const { customers: records } = useCustomers();
  const [saleChanges] = useLocalRecord<Sale | null>("accordee.sales.v1");
  const [customerChanges] = useLocalRecord<{ removed?: boolean }>("accordee.customer-fields.v2");
  const customers = useMemo(() => {
    const people = new Map(
      financeCustomers.filter((c) => !customerChanges[c.id]?.removed).map((c) => [c.id, c]),
    );
    for (const c of records) {
      const base = customerById.get(c.id);
      people.set(c.id, {
        id: c.id,
        name: c.name,
        mesh: "mesh-" + c.mesh,
        owner: c.owner,
        contact: base?.contact || c.founder,
        email: base?.email || c.email,
        address: c.location || base?.address || "",
      });
    }
    return [...people.values()];
  }, [records, customerChanges]);
  const contracts = useMemo(() => {
    const list = new Map(financeContracts.map((c) => [c.id, c]));
    for (const [id, sale] of Object.entries(saleChanges)) {
      if (sale?.family === "contracts")
        list.set(id, {
          id,
          customer: sale.customerId,
          name: sale.title,
          status: sale.status,
          frequency: sale.billing.toLowerCase(),
          annual: sale.annual,
        });
      else if (!sale) list.delete(id);
    }
    return [...list.values()];
  }, [saleChanges]);
  function invoiceFor(
    number: string,
    customerId: string,
    contractId: string,
    template: InvoiceTemplate,
  ) {
    const i = newInvoice(number, customerId, contractId, template),
      c = customers.find((person) => person.id === customerId),
      contract = saleChanges[contractId];
    if (c) {
      i.bill = c.name;
      i.billEmail = c.email;
      i.billAddress = c.address;
    }
    if (contract && template === "Contract billing") {
      const periods = contract.billing === "Monthly" ? 12 : contract.billing === "Quarterly" ? 4 : 1;
      i.title = contract.billing + " invoice · " + contract.plan + " plan";
      i.lines = [
        {
          description: contract.plan + " plan · " + contract.seats + " seats",
          detail: contract.billing + " billing for " + contract.title,
          quantity: 1,
          rate: Math.round((contract.annual * 100) / periods) / 100,
        },
      ];
    }
    return i;
  }
  return { customers, contracts, invoiceFor };
}
