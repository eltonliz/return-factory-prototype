(function () {
  "use strict";

  const STORAGE_KEY = "returnFactoryPrototypeStateV4";

  const text = {
    createDraft: "返厂单已生成，商品已锁定。请填写物流后提交平台审核。",
    cancelLock: "取消后，商品将回到待返厂列表，可重新生成返厂单。",
    submitWithoutLogistics: "请先填写物流信息后再提交审核。",
    submitAudit: "返厂申请已提交，请等待平台审核。",
    reviewingReadonly: "返厂申请审核中，暂不可修改商品和数量。",
    auditReject: "返厂申请审核未通过，请查看驳回原因后重新提交。",
    resubmit: "返厂申请已重新提交，请等待平台审核。",
    logisticsShort: "包裹商品数量小于返厂数量，请补充完整后再保存。",
    logisticsOver: "包裹商品数量不能大于返厂数量，请检查后重新填写。",
    saveLogistics: "物流信息已保存，可提交平台审核。",
    modifyLogistics: "物流信息已修改。",
    submittedLogisticsTip: "供应商尚未确认收货，可修改物流公司、物流单号和凭证。返厂商品及数量如需调整，请联系平台处理。",
    receivedLogisticsGuard: "供应商已确认收货，物流信息不可修改。",
    receiveSuccess: "供应商已确认收货，返厂单已完成。",
    auditPass: "审核已通过，供应商可基于物流包裹确认收货。",
    rejectDone: "审核已驳回，门店可查看驳回原因后重新提交。",
  };

  const ui = {
    surface: "app",
    appTab: "pending",
    adminFilter: "待审核",
    adminSearch: "",
    appSearch: "",
    selectedPendingIds: new Set(),
    selectedRequestId: null,
    modal: null,
    logisticsDraft: [],
    resubmitDraft: null,
  };

  let state = loadState();

  const requirementDocs = {
    app: {
      pending: {
        no: 1,
        title: "待返厂",
        summary: "展示门店当前可生成返厂单的退货商品，门店选择商品后生成返厂单草稿。",
        sections: [
          ["前置条件", ["用户已完成退货或退款流程。", "退货商品需要返厂处理。", "当前商品未生成返厂单，且未处于已锁定、审核中、审核通过、已驳回、已完成状态。", "当前门店具备该商品的返厂操作权限。"]],
          ["后置条件", ["门店勾选商品并点击「生成返厂单」后，系统生成返厂单草稿。", "被选中的商品进入「已锁定」状态，不再展示在「待返厂」列表。", "平台后台暂不可见该返厂单。", "门店可在「已锁定」状态下填写物流。"]],
          ["数据流转", ["用户退货完成 -> 系统生成门店待返厂数据 -> APP 待返厂列表展示 -> 门店勾选商品 -> 生成返厂单草稿 -> 商品进入已锁定"]],
          ["业务规则", ["待返厂列表只展示可生成返厂单的商品。", "已被锁定的商品不可重复生成返厂单。", "同一批次支持勾选多个商品生成返厂单；不同供应商需按供应商拆分返厂单。", "当前原型支持同供应商同商品合并展示，并保留来源订单。"]],
          ["操作条件", ["勾选商品：商品处于待返厂状态时，计入底部已选数量和金额。", "取消勾选：商品已勾选时，从已选统计中移除。", "生成返厂单：已勾选至少 1 个商品时可操作；未勾选时按钮置灰。"]],
          ["字段说明", ["商品名称、退货件数、退款金额、订单号、退款时间、供应商。", "底部展示已选商品件数和预计返厂金额。"]],
        ],
      },
      locked: {
        no: 2,
        title: "已锁定",
        summary: "门店已生成返厂单草稿但尚未提交平台审核，仅门店 APP 可见。",
        sections: [
          ["前置条件", ["门店已在「待返厂」选择商品。", "门店已点击「生成返厂单」。", "系统已生成返厂单草稿。", "返厂单尚未提交平台审核。"]],
          ["后置条件", ["返厂商品进入已锁定状态。", "门店可填写、查看、修改物流信息。", "门店可取消锁定。", "物流填写完整后可提交平台审核，提交后 APP 进入「审核中」，后台生成「待审核」记录。"]],
          ["数据流转", ["待返厂商品 -> 生成返厂单草稿 -> 商品进入已锁定 -> 门店填写物流 -> 门店提交审核 -> APP 进入审核中 -> 后台生成待审核记录"]],
          ["业务规则", ["已锁定是门店 APP 草稿状态，仅门店可见，平台后台不展示。", "已锁定商品不可重复生成返厂单。", "已锁定状态下，门店可完整修改物流信息，包括物流公司、物流单号、包裹商品、包裹数量、运费、凭证、备注。", "取消锁定后，返厂单草稿删除，商品回到「待返厂」。", "提交审核后，不允许再修改返厂商品和返厂数量。"]],
          ["操作条件", ["物流未填写：展示「填写物流 / 取消锁定」。", "物流已填写：展示「查看物流 / 修改物流 / 提交审核 / 取消锁定」。", "未填写物流时提交审核，提示先填写物流。"]],
          ["字段说明", ["返厂单号、商品名称、返厂件数、供应商、创建时间、物流状态、提交状态、返厂金额。"]],
        ],
      },
      reviewing: {
        no: 3,
        title: "审核中",
        summary: "门店已提交平台审核，平台尚未处理；门店不可修改商品和数量。",
        sections: [
          ["前置条件", ["门店已提交平台审核。", "返厂单已在后台生成待审核记录。", "供应商尚未确认收货。"]],
          ["后置条件", ["平台审核通过时，APP 进入「审核通过」。", "平台审核驳回时，APP 进入「已驳回」。", "在平台审核前，门店仍可修改物流基础信息，修改后仍为审核中。"]],
          ["数据流转", ["APP 提交审核 -> 后台生成待审核记录 -> APP 显示审核中 -> 平台审核通过或驳回"]],
          ["业务规则", ["审核中状态下，不允许修改返厂商品。", "审核中状态下，不允许修改返厂数量。", "审核中状态下，不允许取消返厂单。", "供应商未收货前允许门店修改物流基础信息。"]],
          ["操作条件", ["查看详情：展示返厂单详情。", "查看物流：已填写物流时展示物流信息。", "修改物流：供应商未收货时，只可修改物流公司、物流单号、运费、凭证、备注。"]],
          ["字段说明", ["返厂单号、商品名称、返厂件数、供应商、提交时间、物流信息。"]],
        ],
      },
      approved: {
        no: 4,
        title: "审核通过",
        summary: "平台已审核通过返厂申请，等待供应商基于物流包裹确认收货。",
        sections: [
          ["前置条件", ["平台已审核通过返厂申请。", "返厂单未被供应商确认收货。", "返厂单物流信息已填写。"]],
          ["后置条件", ["APP 状态进入「审核通过」。", "供应商可在待收货中查看返厂单。", "供应商确认收货后，APP 状态进入「已完成」。", "供应商未收货前，门店可修改物流基础信息。"]],
          ["数据流转", ["后台审核通过 -> APP 显示审核通过 -> 供应商待收货 -> 供应商确认收货 -> APP 已完成"]],
          ["业务规则", ["审核通过后，不允许修改返厂商品。", "审核通过后，不允许修改返厂数量。", "供应商未收货前允许门店修改物流基础信息。", "修改物流后，APP 主状态仍为「审核通过」。", "供应商已收货后，不允许修改物流。"]],
          ["操作条件", ["查看详情：展示返厂单详情。", "查看物流：展示物流详情。", "修改物流：供应商未收货时允许；供应商已收货时不允许。"]],
          ["字段说明", ["返厂单号、商品名称、返厂件数、供应商、审核通过时间、物流信息、收货状态。"]],
        ],
      },
      rejected: {
        no: 5,
        title: "已驳回",
        summary: "平台审核不通过后，门店查看驳回原因并可重新提交。",
        sections: [
          ["前置条件", ["平台审核不通过。", "平台已填写驳回原因。", "返厂单状态变为已驳回。"]],
          ["后置条件", ["APP 展示已驳回记录。", "门店可查看驳回原因。", "门店可重新提交。", "重新提交后 APP 状态进入「审核中」，后台重新生成「待审核」记录。"]],
          ["数据流转", ["平台审核驳回 -> APP 已驳回 -> 门店查看原因 -> 重新提交 -> 修改商品/数量/物流/备注 -> 再次提交审核 -> 后台重新待审核"]],
          ["业务规则", ["已驳回数据不直接回到「待返厂」。", "已驳回数据保留在「已驳回」列表。", "重新提交时系统带出原申请信息，并展示上次驳回原因。", "重新提交允许修改返厂数量、物流信息、备注。", "原驳回原因和驳回时间保留，申请次数递增。"]],
          ["操作条件", ["查看原因：存在驳回记录时展示驳回原因。", "重新提交：进入返厂单编辑页。", "提交审核：物流完整时 APP 进入审核中，后台进入待审核。"]],
          ["字段说明", ["驳回原因、驳回时间、上次申请信息、申请次数、重新提交时间、重新提交人。"]],
        ],
      },
      done: {
        no: 6,
        title: "已完成",
        summary: "供应商已确认收货，返厂流程结束，物流信息锁定。",
        sections: [
          ["前置条件", ["平台已审核通过。", "供应商已确认收货。", "返厂流程已结束。"]],
          ["后置条件", ["APP 状态进入「已完成」。", "后台状态进入「已收货」。", "物流信息锁定。", "门店不再展示「修改物流」入口。"]],
          ["数据流转", ["供应商确认收货 -> 后台状态变为已收货 -> APP 状态变为已完成 -> 物流信息锁定"]],
          ["业务规则", ["已完成状态只允许查看详情、查看物流、查看收货记录。", "已完成状态不允许修改物流。", "已完成状态不允许重新提交。", "已完成状态不允许取消返厂单。"]],
          ["操作条件", ["查看详情：展示返厂单详情。", "查看物流：展示物流详情。", "查看收货记录：展示供应商收货信息。", "修改物流：已完成状态不允许修改。"]],
          ["字段说明", ["返厂单号、商品名称、返厂件数、供应商、物流信息、收货时间、来源订单号、退款金额。"]],
        ],
      },
    },
    admin: {
      pendingAudit: {
        no: 1,
        title: "待审核",
        summary: "门店已提交返厂申请，平台待处理。",
        sections: [
          ["前置条件", ["门店已在 APP 提交返厂申请。", "返厂单状态为 APP「审核中」。", "平台操作人具备审核权限。"]],
          ["后置条件", ["审核通过时，后台进入「审核通过」或「待收货」，APP 进入「审核通过」。", "审核驳回时，后台进入「已驳回」，APP 进入「已驳回」，门店可查看原因并重新提交。"]],
          ["数据流转", ["门店 APP 提交审核 -> 后台生成待审核记录 -> 平台审核 -> 审核通过 / 审核驳回"]],
          ["业务规则", ["后台只展示已提交审核的返厂单。", "APP「待返厂」和「已锁定」数据不进入后台。", "审核驳回必须填写驳回原因。", "审核通过后，门店不可修改商品和数量。", "供应商未收货前，门店仍可修改物流基础信息。"]],
          ["操作条件", ["查看详情、查看物流、审核通过、审核驳回、查看修改记录。"]],
          ["字段说明", ["返厂单号、门店名称/ID、店长姓名/电话、供应商、退货商品、返厂件数、申请金额、物流信息、物流修改状态、提交时间、审核状态。"]],
        ],
      },
      approved: {
        no: 2,
        title: "审核通过",
        summary: "平台已审核通过，供应商尚未确认收货。",
        sections: [
          ["前置条件", ["返厂单已由平台审核通过。", "返厂单物流信息已填写。", "供应商尚未确认收货。"]],
          ["后置条件", ["后台展示审核通过记录。", "APP 展示「审核通过」状态。", "供应商可查看待收货返厂单。"]],
          ["数据流转", ["平台审核通过 -> 后台进入审核通过 -> APP 进入审核通过 -> 供应商进入待收货"]],
          ["业务规则", ["审核通过后，商品和数量不允许门店修改。", "供应商未收货前，门店修改物流后，后台同步展示最新物流。", "如门店修改过物流，后台展示「物流已修改」标识。", "后台可查看审核记录和物流修改记录。"]],
          ["操作条件", ["查看详情、查看物流、查看审核记录、查看物流修改记录。"]],
          ["字段说明", ["返厂单号、门店、供应商、商品、返厂件数、物流信息、审核通过时间、收货状态、物流修改状态、最近物流修改时间。"]],
        ],
      },
      rejected: {
        no: 3,
        title: "已驳回",
        summary: "平台审核驳回的返厂申请，保留驳回和重新提交记录。",
        sections: [
          ["前置条件", ["平台审核驳回返厂申请。", "平台已填写驳回原因。", "APP 状态已同步为「已驳回」。"]],
          ["后置条件", ["后台保留驳回记录。", "APP 展示驳回原因。", "门店可重新提交。", "重新提交后，后台生成新的待审核记录。"]],
          ["数据流转", ["平台审核驳回 -> 后台状态变为已驳回 -> APP 状态变为已驳回 -> 门店重新提交 -> 后台重新生成待审核记录"]],
          ["业务规则", ["已驳回记录不可覆盖。", "重新提交后，原驳回记录仍可查看。", "后台需支持查看重新提交记录。", "驳回原因必须展示给门店。", "申请次数随重新提交递增。"]],
          ["操作条件", ["查看详情、查看驳回原因、查看重新提交记录。"]],
          ["字段说明", ["返厂单号、门店、供应商、商品、返厂件数、驳回时间、驳回原因、申请次数、驳回人。"]],
        ],
      },
      receiving: {
        no: 4,
        title: "待收货",
        summary: "供应商待确认收货，门店仍可在未收货前修改物流基础信息。",
        sections: [
          ["前置条件", ["平台已审核通过。", "返厂单已进入供应商待收货阶段。", "供应商可查看返厂商品及物流包裹信息。"]],
          ["后置条件", ["供应商确认收货后，后台状态进入「已收货」。", "APP 状态进入「已完成」。", "物流信息锁定。", "门店不再展示「修改物流」入口。"]],
          ["数据流转", ["平台审核通过 -> 供应商待收货 -> 供应商查看物流包裹 -> 供应商确认收货 -> 后台已收货 -> APP 已完成"]],
          ["业务规则", ["待收货状态下，供应商可确认收货。", "待收货状态下，门店仍可修改物流基础信息。", "门店修改物流后，后台和供应商端同步最新物流。", "如门店修改过物流，后台和供应商端展示「物流已修改」标识。", "供应商确认收货后，物流信息锁定。"]],
          ["操作条件", ["查看详情、查看物流、查看物流修改记录、确认收货。"]],
          ["字段说明", ["返厂单号、门店、供应商、商品、返厂件数、物流公司、物流单号、包裹数量、审核通过时间、收货状态、物流修改状态、最近物流修改时间。"]],
        ],
      },
      received: {
        no: 5,
        title: "已收货",
        summary: "供应商确认收货，返厂流程完结。",
        sections: [
          ["前置条件", ["供应商已确认收货。", "后台已生成收货记录。", "APP 已同步为「已完成」。"]],
          ["后置条件", ["返厂流程结束。", "门店不可修改物流。", "平台和供应商可查看收货记录。", "APP 仅支持查看详情、查看物流、查看收货记录。"]],
          ["数据流转", ["供应商确认收货 -> 后台状态变为已收货 -> APP 状态变为已完成 -> 物流信息锁定"]],
          ["业务规则", ["已收货后，物流信息不可修改。", "门店不再展示「修改物流」入口。", "平台可查看物流修改记录。", "返厂流程完结。"]],
          ["操作条件", ["查看详情、查看物流、查看收货记录、查看物流修改记录。", "修改物流：已收货状态不允许。"]],
          ["字段说明", ["返厂单号、门店、供应商、商品、返厂件数、实收件数、收货时间、收货人、收货状态、物流修改状态。"]],
        ],
      },
    },
  };

  function createSeedState() {
    return {
      nextSeq: 16,
      pendingProducts: [
        pendingProduct(
          "pending-2046103614459740161-1",
          "SKU-XH-001",
          "雪花_复制小",
          1,
          0,
          "供应商 A",
          "2046103614459740161",
          "2026-04-20 14:55:12"
        ),
        pendingProduct(
          "pending-2017550169612222465-1",
          "SKU-ZZZ-001",
          "测试商品zzz1个",
          1,
          0.01,
          "供应商 B",
          "2017550169612222465",
          "2026-01-31 18:48:48"
        ),
        pendingProduct(
          "pending-2046103614459740162-1",
          "SKU-XH-001",
          "雪花_复制小",
          1,
          0,
          "供应商 A",
          "2046103614459740162",
          "2026-04-21 09:18:30"
        ),
      ],
      requests: [
        {
          id: "RF202607090010",
          storeName: "广州天河店",
          storeId: "GZ001",
          managerName: "林",
          managerPhone: "13229424853",
          supplier: "供应商 A",
          products: [factoryProduct("SKU-XH-001", "雪花_复制小", 1, 0, "2046103614459740161", "2026-04-20 14:55:12")],
          createTime: "2026-07-09 13:05:00",
          submitTime: "",
          approvedTime: "",
          rejectTime: "",
          receiveTime: "",
          auditStatus: "未提交",
          logisticsStatus: "未填写",
          receiveStatus: "待收货",
          returnFactoryStatus: "已锁定",
          submittedToPlatform: false,
          applicationAttempts: 1,
          applyRemark: "门店已生成返厂单，待填写物流。",
          rejectedReason: "",
          rejectionHistory: [],
          packages: [],
          logisticsModified: false,
          logisticsModifiedAt: "",
          logisticsLogs: [],
          receive: null,
          logs: ["2026-07-09 13:05:00 门店生成返厂单，商品进入已锁定"],
        },
        {
          id: "RF202607090011",
          storeName: "深圳南山店",
          storeId: "SZ002",
          managerName: "陈",
          managerPhone: "13600001111",
          supplier: "供应商 B",
          products: [factoryProduct("SKU-ZZZ-001", "测试商品zzz1个", 2, 0.02, "2017550169612222465", "2026-01-31 18:48:48")],
          createTime: "2026-07-09 13:18:00",
          submitTime: "",
          approvedTime: "",
          rejectTime: "",
          receiveTime: "",
          auditStatus: "未提交",
          logisticsStatus: "已填写",
          receiveStatus: "待收货",
          returnFactoryStatus: "已锁定",
          submittedToPlatform: false,
          applicationAttempts: 1,
          applyRemark: "物流已填写，待提交平台审核。",
          rejectedReason: "",
          rejectionHistory: [],
          packages: [
            logisticsPackage("PKG-RF011-1", 1, "圆通", "YT202607090011", 8, "物流面单照片", "同一包裹寄回", [
              packageItem("SKU-ZZZ-001", "测试商品zzz1个", 2),
            ], [
              logisticsTrace("2026-07-09 13:26:00", "门店已保存物流信息，待提交平台审核", "深圳南山店"),
              logisticsTrace("2026-07-09 13:40:00", "物流单号已生成，等待门店确认提交", "深圳南山店"),
            ]),
          ],
          logisticsModified: false,
          logisticsModifiedAt: "",
          logisticsLogs: [],
          receive: null,
          logs: ["2026-07-09 13:18:00 门店生成返厂单", "2026-07-09 13:26:00 门店保存物流信息"],
        },
        {
          id: "RF202607090012",
          storeName: "广州天河店",
          storeId: "GZ001",
          managerName: "林",
          managerPhone: "13229424853",
          supplier: "供应商 A",
          products: [factoryProduct("SKU-XH-001", "雪花_复制小", 1, 0, "2046103614459740161", "2026-04-20 14:55:12")],
          createTime: "2026-07-09 13:40:00",
          submitTime: "2026-07-09 14:20:00",
          approvedTime: "",
          rejectTime: "",
          receiveTime: "",
          auditStatus: "待审核",
          logisticsStatus: "已填写",
          receiveStatus: "待收货",
          returnFactoryStatus: "审核中",
          submittedToPlatform: true,
          applicationAttempts: 1,
          applyRemark: "物流已填写，等待平台审核。",
          rejectedReason: "",
          rejectionHistory: [],
          packages: [
            logisticsPackage("PKG-RF012-1", 1, "顺丰", "SF202607090012", 6, "物流面单照片", "待审核期间允许修改基础物流信息", [
              packageItem("SKU-XH-001", "雪花_复制小", 1),
            ], [
              logisticsTrace("2026-07-09 13:55:00", "门店已交寄，快件已揽收", "广州天河店"),
              logisticsTrace("2026-07-09 14:20:00", "返厂单已提交平台审核，物流信息同步至后台", "平台后台"),
            ]),
          ],
          logisticsModified: false,
          logisticsModifiedAt: "",
          logisticsLogs: [],
          receive: null,
          logs: ["2026-07-09 13:40:00 门店生成返厂单", "2026-07-09 14:20:00 门店提交平台审核"],
        },
        {
          id: "RF202607090013",
          storeName: "广州天河店",
          storeId: "GZ001",
          managerName: "林",
          managerPhone: "13229424853",
          supplier: "供应商 A",
          products: [
            factoryProduct("SKU-XH-001", "雪花_复制小", 5, 0, "2046103614459740161", "2026-04-20 14:55:12"),
            factoryProduct("SKU-ZZZ-001", "测试商品zzz1个", 2, 0.02, "2017550169612222465", "2026-01-31 18:48:48"),
          ],
          createTime: "2026-07-09 11:10:00",
          submitTime: "2026-07-09 11:45:00",
          approvedTime: "2026-07-09 12:05:00",
          rejectTime: "",
          receiveTime: "",
          auditStatus: "审核通过",
          logisticsStatus: "已填写",
          receiveStatus: "待收货",
          returnFactoryStatus: "审核通过",
          submittedToPlatform: true,
          platformStage: "待收货",
          applicationAttempts: 1,
          applyRemark: "多包裹寄回，待供应商确认收货。",
          rejectedReason: "",
          rejectionHistory: [],
          packages: [
            logisticsPackage("PKG-RF013-1", 1, "中通", "ZT998877", 12, "物流面单照片", "物流单号填写错误后已修改", [
              packageItem("SKU-XH-001", "雪花_复制小", 3),
              packageItem("SKU-ZZZ-001", "测试商品zzz1个", 2),
            ], [
              logisticsTrace("2026-07-09 11:30:00", "门店已保存包裹物流信息", "广州天河店"),
              logisticsTrace("2026-07-09 11:50:00", "快件已揽收", "广州天河店"),
              logisticsTrace("2026-07-09 12:18:00", "门店修改物流信息：顺丰 SF123456 改为中通 ZT998877", "广州天河店"),
              logisticsTrace("2026-07-09 12:45:00", "运输中，发往供应商仓", "华南中转场"),
            ]),
            logisticsPackage("PKG-RF013-2", 2, "圆通", "YT888888", 8, "物流面单照片", "雪花拆分到第二个包裹", [
              packageItem("SKU-XH-001", "雪花_复制小", 2),
              packageItem("SKU-ZZZ-001", "测试商品zzz1个", 0),
            ], [
              logisticsTrace("2026-07-09 11:30:00", "门店已保存包裹物流信息", "广州天河店"),
              logisticsTrace("2026-07-09 12:10:00", "圆通已揽收", "广州天河店"),
              logisticsTrace("2026-07-09 13:00:00", "运输中，发往供应商仓", "广州转运中心"),
            ]),
          ],
          logisticsModified: true,
          logisticsModifiedAt: "2026-07-09 12:18:00",
          logisticsLogs: [
            logisticsLog({
              time: "2026-07-09 12:18:00",
              id: "RF202607090013",
              beforeCompany: "顺丰",
              afterCompany: "中通",
              beforeTrackingNo: "SF123456",
              afterTrackingNo: "ZT998877",
              beforeFreight: 12,
              afterFreight: 12,
              reason: "物流单号填写错误",
              receiveStatus: "待收货",
            }),
          ],
          receive: null,
          logs: [
            "2026-07-09 11:10:00 门店生成返厂单",
            "2026-07-09 11:30:00 门店保存 2 个物流包裹",
            "2026-07-09 11:45:00 门店提交平台审核",
            "2026-07-09 12:05:00 平台审核通过",
            "2026-07-09 12:18:00 门店修改物流：物流单号填写错误",
          ],
        },
        {
          id: "RF202607090014",
          storeName: "广州天河店",
          storeId: "GZ001",
          managerName: "林",
          managerPhone: "13229424853",
          supplier: "供应商 A",
          products: [factoryProduct("SKU-XH-001", "雪花_复制小", 1, 0, "2046103614459740161", "2026-04-20 14:55:12")],
          createTime: "2026-07-09 10:00:00",
          submitTime: "2026-07-09 10:22:00",
          approvedTime: "",
          rejectTime: "2026-07-09 10:50:00",
          receiveTime: "",
          auditStatus: "已驳回",
          logisticsStatus: "已填写",
          receiveStatus: "待收货",
          returnFactoryStatus: "已驳回",
          submittedToPlatform: true,
          applicationAttempts: 1,
          applyRemark: "平台驳回后待重新提交。",
          rejectedReason: "返厂数量与退货明细不一致",
          rejectionHistory: [
            {
              attempt: 1,
              time: "2026-07-09 10:50:00",
              reason: "返厂数量与退货明细不一致",
            },
          ],
          packages: [
            logisticsPackage("PKG-RF014-1", 1, "顺丰", "SF202607090014", 6, "物流面单照片", "驳回后可重新提交时修改", [
              packageItem("SKU-XH-001", "雪花_复制小", 1),
            ], [
              logisticsTrace("2026-07-09 10:05:00", "门店已保存物流信息", "广州天河店"),
              logisticsTrace("2026-07-09 10:22:00", "返厂单已提交平台审核，物流信息同步至后台", "平台后台"),
              logisticsTrace("2026-07-09 10:50:00", "平台审核驳回，物流待门店复核", "平台后台"),
            ]),
          ],
          logisticsModified: false,
          logisticsModifiedAt: "",
          logisticsLogs: [],
          receive: null,
          logs: [
            "2026-07-09 10:00:00 门店生成返厂单",
            "2026-07-09 10:22:00 门店提交平台审核",
            "2026-07-09 10:50:00 平台审核驳回：返厂数量与退货明细不一致",
          ],
        },
        {
          id: "RF202607090015",
          storeName: "佛山禅城店",
          storeId: "FS003",
          managerName: "周",
          managerPhone: "13800002222",
          supplier: "供应商 C",
          products: [factoryProduct("SKU-KD-002", "普通快速到家", 2, 10, "2046763548897574914", "2026-05-08 11:33:22")],
          createTime: "2026-07-09 08:20:00",
          submitTime: "2026-07-09 08:40:00",
          approvedTime: "2026-07-09 09:05:00",
          rejectTime: "",
          receiveTime: "2026-07-09 13:16:35",
          auditStatus: "审核通过",
          logisticsStatus: "已填写",
          receiveStatus: "已收货",
          returnFactoryStatus: "已完成",
          submittedToPlatform: true,
          applicationAttempts: 1,
          applyRemark: "供应商已确认收货。",
          rejectedReason: "",
          rejectionHistory: [],
          packages: [
            logisticsPackage("PKG-RF015-1", 1, "圆通", "YT2346578990", 10, "物流面单照片", "正常收货", [
              packageItem("SKU-KD-002", "普通快速到家", 2),
            ], [
              logisticsTrace("2026-07-09 08:32:00", "门店已交寄，快件已揽收", "佛山禅城店"),
              logisticsTrace("2026-07-09 10:20:00", "运输中，发往供应商仓", "佛山转运中心"),
              logisticsTrace("2026-07-09 12:40:00", "已到达供应商仓，等待盘点", "供应商 C 仓"),
              logisticsTrace("2026-07-09 13:16:35", "供应商已确认收货，返厂单完成", "供应商 C 仓"),
            ]),
          ],
          logisticsModified: false,
          logisticsModifiedAt: "",
          logisticsLogs: [],
          receive: {
            time: "2026-07-09 13:16:35",
            voucher: "收货凭证照片",
            remark: "实收数量与申请数量一致",
            summaries: [
              {
                skuId: "SKU-KD-002",
                productName: "普通快速到家",
                applyQty: 2,
                sentQty: 2,
                receivedQty: 2,
                diffQty: 0,
                diffType: "无差异",
                reason: "",
              },
            ],
          },
          logs: [
            "2026-07-09 08:20:00 门店生成返厂单",
            "2026-07-09 08:40:00 门店提交平台审核",
            "2026-07-09 09:05:00 平台审核通过",
            "2026-07-09 13:16:35 供应商确认收货，返厂单完成",
          ],
        },
      ],
    };
  }

  function pendingProduct(id, skuId, productName, returnCount, refundAmount, supplier, orderNo, refundTime) {
    return {
      id,
      skuId,
      productName,
      returnCount,
      refundAmount,
      supplier,
      orderNo,
      refundTime,
      availableQty: returnCount,
    };
  }

  function factoryProduct(skuId, productName, applyQty, refundAmount, orderNo, refundTime) {
    return {
      skuId,
      productName,
      applyQty,
      refundAmount,
      orderNo,
      refundTime,
      availableQty: applyQty,
    };
  }

  function packageItem(skuId, productName, qty) {
    return { skuId, productName, qty };
  }

  function logisticsPackage(id, seq, company, trackingNo, freight, voucher, remark, items, traces = []) {
    return { id, seq, company, trackingNo, freight, voucher, remark, items, traces };
  }

  function logisticsTrace(time, content, location) {
    return { time, content, location };
  }

  function logisticsLog({ time, id, beforeCompany, afterCompany, beforeTrackingNo, afterTrackingNo, beforeFreight, afterFreight, reason, receiveStatus }) {
    return {
      type: "修改物流",
      operator: "林",
      role: "门店",
      time,
      returnNo: id,
      beforeCompany,
      afterCompany,
      beforeTrackingNo,
      afterTrackingNo,
      beforeFreight,
      afterFreight,
      reason,
      receiveStatus,
      source: "APP",
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedState();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.pendingProducts) || !Array.isArray(parsed.requests)) return createSeedState();
      return parsed;
    } catch (error) {
      return createSeedState();
    }
  }

  function persist() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function money(value) {
    return `¥${Number(value || 0).toFixed(2)}`;
  }

  function nowText() {
    const date = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function generateReturnNo() {
    const id = `RF20260709${String(state.nextSeq).padStart(4, "0")}`;
    state.nextSeq += 1;
    return id;
  }

  function qtyTotal(request) {
    return request.products.reduce((sum, item) => sum + Number(item.applyQty || 0), 0);
  }

  function amountTotal(request) {
    return request.products.reduce((sum, item) => sum + Number(item.refundAmount || 0), 0);
  }

  function productSummary(request) {
    if (!request.products.length) return "-";
    if (request.products.length === 1) return request.products[0].productName;
    return `${request.products[0].productName} 等 ${request.products.length} 种`;
  }

  function sourceOrderText(item) {
    return (item.sourceOrders?.length ? item.sourceOrders : [item.orderNo]).filter(Boolean).join("、") || "-";
  }

  function sourceRefundTimeText(item) {
    return (item.sourceRefundTimes?.length ? item.sourceRefundTimes : [item.refundTime]).filter(Boolean).join("、") || "-";
  }

  function normalizeSearch(value) {
    return String(value || "").trim().toLowerCase();
  }

  function matchesPendingSearch(item, keyword) {
    if (!keyword) return true;
    return [item.productName, item.supplier, item.orderNo].some((value) => String(value || "").toLowerCase().includes(keyword));
  }

  function matchesRequestSearch(request, keyword) {
    if (!keyword) return true;
    const productTexts = request.products.flatMap((item) => [item.productName, sourceOrderText(item), sourceRefundTimeText(item)]);
    const packageTexts = (request.packages || []).flatMap((pkg) => [
      pkg.company,
      pkg.trackingNo,
      pkg.remark,
      ...(pkg.traces || []).flatMap((trace) => [trace.content, trace.location]),
    ]);
    const logisticsLogTexts = (request.logisticsLogs || []).flatMap((log) => [
      log.beforeCompany,
      log.afterCompany,
      log.beforeTrackingNo,
      log.afterTrackingNo,
      log.reason,
    ]);
    return [
      request.id,
      request.supplier,
      request.storeName,
      request.auditStatus,
      request.logisticsStatus,
      request.receiveStatus,
      request.rejectedReason,
      ...productTexts,
      ...packageTexts,
      ...logisticsLogTexts,
    ].some((value) => String(value || "").toLowerCase().includes(keyword));
  }

  function aggregatePendingItems(items) {
    const grouped = new Map();
    items.forEach((item) => {
      const key = `${item.supplier}__${item.skuId}__${item.productName}`;
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, {
          skuId: item.skuId,
          productName: item.productName,
          applyQty: Number(item.availableQty || 0),
          refundAmount: Number(item.refundAmount || 0),
          orderNo: item.orderNo,
          refundTime: item.refundTime,
          availableQty: Number(item.availableQty || 0),
          sourceOrders: [item.orderNo],
          sourceRefundTimes: [item.refundTime],
        });
        return;
      }
      existing.applyQty += Number(item.availableQty || 0);
      existing.availableQty += Number(item.availableQty || 0);
      existing.refundAmount += Number(item.refundAmount || 0);
      if (!existing.sourceOrders.includes(item.orderNo)) existing.sourceOrders.push(item.orderNo);
      if (!existing.sourceRefundTimes.includes(item.refundTime)) existing.sourceRefundTimes.push(item.refundTime);
      existing.orderNo = existing.sourceOrders.join("、");
      existing.refundTime = existing.sourceRefundTimes.join("、");
    });
    return [...grouped.values()];
  }

  function selectedPendingItems() {
    return state.pendingProducts.filter((item) => ui.selectedPendingIds.has(item.id));
  }

  function selectedPendingGroups() {
    return selectedPendingItems().reduce((map, item) => {
      if (!map[item.supplier]) map[item.supplier] = [];
      map[item.supplier].push(item);
      return map;
    }, {});
  }

  function packageCompanies(request) {
    return [...new Set((request.packages || []).map((pkg) => pkg.company).filter(Boolean))].join("、") || "-";
  }

  function packageNumbers(request) {
    return (request.packages || []).map((pkg) => pkg.trackingNo).filter(Boolean).join("、") || "-";
  }

  function logisticsSummary(request) {
    if (!request.packages?.length) return "-";
    if (request.packages.length > 1) return `共 ${request.packages.length} 个包裹`;
    return packageNumbers(request);
  }

  function packageTotals(packages) {
    return (packages || []).reduce((map, pkg) => {
      (pkg.items || []).forEach((item) => {
        map[item.skuId] = Number(map[item.skuId] || 0) + Number(item.qty || 0);
      });
      return map;
    }, {});
  }

  function packageTraceList(request, pkg) {
    if (Array.isArray(pkg.traces) && pkg.traces.length) return pkg.traces;
    if (!pkg.trackingNo) return [];
    const traces = [];
    const savedTime = request.submitTime || request.createTime;
    if (savedTime) traces.push(logisticsTrace(savedTime, "门店已保存物流信息", request.storeName));
    if (request.submitTime) traces.push(logisticsTrace(request.submitTime, "返厂单已提交平台审核，物流信息同步至后台", "平台后台"));
    if (request.approvedTime) traces.push(logisticsTrace(request.approvedTime, "平台审核通过，待供应商确认收货", "平台后台"));
    if (request.rejectTime && request.auditStatus === "已驳回") traces.push(logisticsTrace(request.rejectTime, "平台审核驳回，物流待门店复核", "平台后台"));
    if (request.receiveStatus === "已收货" && (request.receive?.time || request.receiveTime)) {
      traces.push(logisticsTrace(request.receive?.time || request.receiveTime, "供应商已确认收货，返厂单完成", request.supplier));
    }
    return traces;
  }

  function allLogisticsTraces(request) {
    return (request.packages || [])
      .flatMap((pkg, index) =>
        packageTraceList(request, pkg).map((trace) => ({
          ...trace,
          packageSeq: index + 1,
          company: pkg.company,
          trackingNo: pkg.trackingNo,
        }))
      )
      .sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")));
  }

  function latestTrace(request) {
    const traces = allLogisticsTraces(request);
    return traces[traces.length - 1] || null;
  }

  function latestTraceText(request) {
    const trace = latestTrace(request);
    if (!trace) return "-";
    return `${trace.time} ${trace.content}`;
  }

  function appendPackageTrace(request, content, location, time) {
    (request.packages || []).forEach((pkg) => {
      const existing = Array.isArray(pkg.traces) && pkg.traces.length ? pkg.traces : packageTraceList(request, pkg);
      pkg.traces = [...existing, logisticsTrace(time, content, location)];
    });
  }

  function appStatus(request) {
    if (request.receiveStatus === "已收货") return "已完成";
    if (request.auditStatus === "已驳回") return "已驳回";
    if (!request.submittedToPlatform) return "已锁定";
    if (request.auditStatus === "待审核") return "审核中";
    if (request.auditStatus === "审核通过") return "审核通过";
    return request.returnFactoryStatus || "已锁定";
  }

  function platformStatus(request) {
    if (!request.submittedToPlatform) return null;
    if (request.receiveStatus === "已收货") return "已收货";
    if (request.auditStatus === "已驳回") return "已驳回";
    if (request.auditStatus === "待审核") return "待审核";
    if (request.auditStatus === "审核通过" && request.platformStage === "审核通过") return "审核通过";
    if (request.auditStatus === "审核通过") return "待收货";
    return null;
  }

  function logisticsEditable(request) {
    return request.receiveStatus !== "已收货" && request.returnFactoryStatus !== "已关闭";
  }

  function statusClass(status) {
    if (!status) return "neutral";
    if (status.includes("驳回")) return "danger";
    if (status.includes("完成") || status.includes("通过") || status.includes("已收货") || status.includes("已填写")) return "success";
    if (status.includes("待") || status.includes("未")) return "warning";
    if (status.includes("锁定") || status.includes("修改")) return "blue";
    return "neutral";
  }

  function tag(label, cls) {
    return `<span class="tag ${cls || statusClass(label)}">${escapeHtml(label || "-")}</span>`;
  }

  function render() {
    const workspace = document.querySelector(".workspace");
    const appStage = document.getElementById("appStage");
    const adminStage = document.getElementById("adminStage");
    workspace.classList.toggle("app-only", ui.surface === "app");
    workspace.classList.toggle("admin-only", ui.surface === "admin");
    appStage.classList.toggle("hidden-stage", ui.surface !== "app");
    adminStage.classList.toggle("hidden-stage", ui.surface !== "admin");
    document.querySelectorAll("[data-action='focus-app']").forEach((btn) => btn.classList.toggle("active", ui.surface === "app"));
    document.querySelectorAll("[data-action='focus-admin']").forEach((btn) => btn.classList.toggle("active", ui.surface === "admin"));
    appStage.innerHTML = ui.surface === "app" ? renderApp() : "";
    adminStage.innerHTML = ui.surface === "admin" ? renderAdmin() : "";
    renderModal();
    keepActiveAppTabVisible();
  }

  function keepActiveAppTabVisible() {
    if (ui.surface !== "app") return;
    const tabs = document.querySelector(".mobile-tabs");
    const active = tabs?.querySelector(".mobile-tab.active");
    if (!tabs || !active) return;
    const wrap = active.closest(".mobile-tab-wrap") || active;
    const targetLeft = wrap.offsetLeft - (tabs.clientWidth - wrap.offsetWidth) / 2;
    tabs.scrollLeft = Math.max(0, targetLeft);
  }

  function toast(message) {
    const root = document.getElementById("toastRoot");
    if (!root) return;
    const item = document.createElement("div");
    item.className = "toast";
    item.textContent = message;
    root.appendChild(item);
    window.setTimeout(() => item.remove(), 3200);
  }

  function renderApp() {
    return `
      <div class="phone-shell">
        <div class="mobile-nav">
          <div class="back-icon"></div>
          <div class="mobile-title">退货返厂</div>
          <div class="mobile-tools">
            <span class="dot-more">•••</span>
            <span class="tool-line"></span>
            <span class="tool-circle"></span>
          </div>
        </div>
        <div class="app-global-search">
          <input type="search" placeholder="搜索商品名称" value="${escapeHtml(ui.appSearch)}" data-action="app-search" />
        </div>
        <div class="mobile-tabs">
          ${appTab("pending", "待返厂")}
          ${appTab("locked", "已锁定")}
          ${appTab("reviewing", "审核中")}
          ${appTab("approved", "审核通过")}
          ${appTab("rejected", "已驳回")}
          ${appTab("done", "已完成")}
        </div>
        ${renderAppContent()}
      </div>
    `;
  }

  function appTab(id, label) {
    const doc = requirementDocs.app[id];
    return `
      <div class="mobile-tab-wrap">
        <button class="mobile-tab ${ui.appTab === id ? "active" : ""}" type="button" data-action="app-tab" data-tab="${id}">${label}</button>
        <button class="requirement-badge app-badge" type="button" data-action="open-requirement" data-surface="app" data-key="${id}" aria-label="查看${label}说明">${doc.no}</button>
      </div>
    `;
  }

  function renderAppContent() {
    if (ui.appTab === "pending") return renderPendingApp();
    if (ui.appTab === "done") return renderDoneApp();
    return renderAppRequestList();
  }

  function renderPendingApp() {
    const selected = state.pendingProducts.filter((item) => ui.selectedPendingIds.has(item.id));
    const selectedQty = selected.reduce((sum, item) => sum + Number(item.availableQty || 0), 0);
    const selectedAmount = selected.reduce((sum, item) => sum + Number(item.refundAmount || 0), 0);
    const keyword = normalizeSearch(ui.appSearch);
    const filteredProducts = state.pendingProducts.filter((item) => matchesPendingSearch(item, keyword));
    const body = filteredProducts.length
      ? filteredProducts
          .map((item) => {
            const checked = ui.selectedPendingIds.has(item.id);
            return `
              <div class="pending-row">
                <label class="check-holder">
                  <input type="checkbox" ${checked ? "checked" : ""} data-action="toggle-pending" data-id="${item.id}" aria-label="选择 ${escapeHtml(item.productName)}" />
                </label>
                <article class="mobile-card ${checked ? "selected" : ""}">
                  <div class="mobile-card-title">
                    <strong>${escapeHtml(item.productName)}</strong>
                    <span>退货件数 <span class="mobile-count">(${item.returnCount})</span></span>
                  </div>
                  <div class="mobile-info-box">
                    <div class="info-line"><span>退款金额</span><span>${money(item.refundAmount)}</span></div>
                    <div class="info-line"><span>订单号</span><span>${escapeHtml(item.orderNo)}</span></div>
                    <div class="info-line"><span>退款时间</span><span>${escapeHtml(item.refundTime)}</span></div>
                    <div class="info-line"><span>供应商</span><span>${escapeHtml(item.supplier)}</span></div>
                  </div>
                </article>
              </div>
            `;
          })
          .join("")
      : renderAppEmpty(state.pendingProducts.length ? "未搜索到匹配商品" : "暂无可生成返厂单的商品");
    return `
      <div class="phone-content">
        ${body}
        ${filteredProducts.length ? '<div class="end-text">没有更多了</div>' : ""}
      </div>
      <div class="mobile-bottom-bar">
        <div class="bottom-stats">
          <div>已选商品件数：<strong>${selectedQty}</strong></div>
          <div>预计返厂金额：<strong>${money(selectedAmount)}</strong></div>
        </div>
        <button class="primary-pill" type="button" data-action="generate-draft" ${selectedQty ? "" : "disabled"}>生成返厂单</button>
      </div>
    `;
  }

  function renderAppRequestList() {
    const label = appTabLabel(ui.appTab);
    const keyword = normalizeSearch(ui.appSearch);
    const baseRequests = state.requests.filter((request) => appStatus(request) === label);
    const requests = baseRequests.filter((request) => matchesRequestSearch(request, keyword));
    if (!requests.find((item) => item.id === ui.selectedRequestId)) ui.selectedRequestId = requests[0]?.id || null;
    const selected = requests.find((item) => item.id === ui.selectedRequestId) || null;
    const body = requests.length
      ? requests
          .map((request) => {
            const checked = request.id === ui.selectedRequestId;
            return `
              <div class="locked-row">
                <label class="check-holder">
                  <input type="radio" name="appRequest" ${checked ? "checked" : ""} data-action="select-request" data-id="${request.id}" />
                </label>
                <article class="mobile-card ${checked ? "selected" : ""}" data-action="select-request" data-id="${request.id}">
                  <div class="mobile-card-title">
                    <strong>${request.id}</strong>
                    ${tag(label)}
                  </div>
                  <div class="mobile-info-box">${renderAppFields(request)}</div>
                  ${renderAppTip(request)}
                </article>
              </div>
            `;
          })
          .join("")
      : renderAppEmpty(baseRequests.length ? `未搜索到匹配${label}返厂单` : `暂无${label}返厂单`);
    return `
      <div class="phone-content">
        ${body}
        ${requests.length ? '<div class="end-text">没有更多了</div>' : ""}
      </div>
      <div class="mobile-bottom-bar">
        <div class="bottom-stats">
          <div>当前单据：<strong>${selected ? selected.id : "未选择"}</strong></div>
          <div>物流状态：<strong>${selected ? selected.logisticsStatus : "-"}</strong></div>
        </div>
        <div class="bottom-action-group">${renderAppActions(selected)}</div>
      </div>
    `;
  }

  function appTabLabel(tab) {
    const map = {
      locked: "已锁定",
      reviewing: "审核中",
      approved: "审核通过",
      rejected: "已驳回",
    };
    return map[tab] || "待返厂";
  }

  function renderAppFields(request) {
    const status = appStatus(request);
    const common = `
      <div class="info-line"><span>商品名称</span><span>${escapeHtml(productSummary(request))}</span></div>
      <div class="info-line"><span>返厂件数</span><span>${qtyTotal(request)}</span></div>
      <div class="info-line"><span>供应商</span><span>${escapeHtml(request.supplier)}</span></div>
    `;
    if (status === "已锁定") {
      return `
        ${common}
        <div class="info-line"><span>创建时间</span><span>${escapeHtml(request.createTime)}</span></div>
        <div class="info-line"><span>物流状态</span><span>${escapeHtml(request.logisticsStatus)}</span></div>
        ${request.logisticsStatus === "已填写" ? `<div class="info-line"><span>最新轨迹</span><span>${escapeHtml(latestTraceText(request))}</span></div>` : ""}
        <div class="info-line"><span>提交状态</span><span>未提交审核</span></div>
      `;
    }
    if (status === "审核中") {
      return `
        ${common}
        <div class="info-line"><span>提交时间</span><span>${escapeHtml(request.submitTime || "-")}</span></div>
        <div class="info-line"><span>物流信息</span><span>${escapeHtml(request.logisticsStatus)}</span></div>
        ${request.logisticsStatus === "已填写" ? `<div class="info-line"><span>最新轨迹</span><span>${escapeHtml(latestTraceText(request))}</span></div>` : ""}
      `;
    }
    if (status === "审核通过") {
      return `
        ${common}
        <div class="info-line"><span>审核通过时间</span><span>${escapeHtml(request.approvedTime || "-")}</span></div>
        <div class="info-line"><span>物流单号</span><span>${escapeHtml(logisticsSummary(request))}</span></div>
        ${request.logisticsStatus === "已填写" ? `<div class="info-line"><span>最新轨迹</span><span>${escapeHtml(latestTraceText(request))}</span></div>` : ""}
        <div class="info-line"><span>收货状态</span><span>待供应商收货</span></div>
      `;
    }
    if (status === "已驳回") {
      return `
        ${common}
        <div class="info-line"><span>提交时间</span><span>${escapeHtml(request.submitTime || "-")}</span></div>
        <div class="info-line"><span>驳回时间</span><span>${escapeHtml(request.rejectTime || "-")}</span></div>
        <div class="info-line"><span>驳回原因</span><span>${escapeHtml(request.rejectedReason || "-")}</span></div>
        <div class="info-line"><span>申请次数</span><span>${Number(request.applicationAttempts || 1)}</span></div>
      `;
    }
    return common;
  }

  function renderAppTip(request) {
    const status = appStatus(request);
    if (status === "审核中") return `<div class="risk-tip">${text.reviewingReadonly}</div>`;
    if (status === "审核通过" && request.logisticsModified) return `<div class="risk-tip">最近物流修改时间：${escapeHtml(request.logisticsModifiedAt || "-")}</div>`;
    if (status === "已驳回") return `<div class="risk-tip">${text.auditReject}</div>`;
    return "";
  }

  function renderAppActions(request) {
    if (!request) return `<button class="primary-pill" type="button" disabled>请选择返厂单</button>`;
    const status = appStatus(request);
    if (status === "已锁定" && request.logisticsStatus !== "已填写") {
      return `
        <button class="primary-pill" type="button" data-action="open-logistics-edit" data-id="${request.id}" data-mode="fill">填写物流</button>
        <button class="secondary-pill" type="button" data-action="cancel-lock" data-id="${request.id}">取消锁定</button>
      `;
    }
    if (status === "已锁定") {
      return `
        <button class="secondary-pill" type="button" data-action="open-logistics-view" data-id="${request.id}">查看物流</button>
        <button class="secondary-pill" type="button" data-action="open-logistics-edit" data-id="${request.id}" data-mode="modify-full">修改物流</button>
        <button class="primary-pill" type="button" data-action="submit-audit" data-id="${request.id}">提交审核</button>
        <button class="secondary-pill" type="button" data-action="cancel-lock" data-id="${request.id}">取消锁定</button>
      `;
    }
    if (status === "审核中") {
      if (request.logisticsStatus !== "已填写") {
        return `
          <button class="secondary-pill" type="button" data-action="open-app-detail" data-id="${request.id}">查看详情</button>
          <button class="primary-pill" type="button" data-action="open-logistics-edit" data-id="${request.id}" data-mode="fill">填写物流</button>
        `;
      }
      return `
        <button class="secondary-pill" type="button" data-action="open-app-detail" data-id="${request.id}">查看详情</button>
        <button class="secondary-pill" type="button" data-action="open-logistics-view" data-id="${request.id}">查看物流</button>
        <button class="primary-pill" type="button" data-action="open-logistics-edit" data-id="${request.id}" data-mode="modify-basic">修改物流</button>
      `;
    }
    if (status === "审核通过") {
      if (request.logisticsStatus !== "已填写") {
        return `
          <button class="secondary-pill" type="button" data-action="open-app-detail" data-id="${request.id}">查看详情</button>
          <button class="primary-pill" type="button" data-action="open-logistics-edit" data-id="${request.id}" data-mode="fill">填写物流</button>
        `;
      }
      return `
        <button class="secondary-pill" type="button" data-action="open-app-detail" data-id="${request.id}">查看详情</button>
        <button class="secondary-pill" type="button" data-action="open-logistics-view" data-id="${request.id}">查看物流</button>
        <button class="primary-pill" type="button" data-action="open-logistics-edit" data-id="${request.id}" data-mode="modify-basic">修改物流</button>
      `;
    }
    if (status === "已驳回") {
      return `
        <button class="secondary-pill" type="button" data-action="open-reject-reason" data-id="${request.id}">查看原因</button>
        <button class="primary-pill" type="button" data-action="open-resubmit" data-id="${request.id}">重新提交</button>
      `;
    }
    return `<button class="primary-pill" type="button" data-action="open-app-detail" data-id="${request.id}">查看详情</button>`;
  }

  function renderDoneApp() {
    const keyword = normalizeSearch(ui.appSearch);
    const baseDone = state.requests.filter((request) => appStatus(request) === "已完成");
    const done = baseDone.filter((request) => matchesRequestSearch(request, keyword));
    const cards = done.length
      ? done
          .map(
            (request) => `
              <article class="mobile-card app-card-gap">
                <div class="mobile-card-title">
                  <strong>${request.id}</strong>
                  ${tag("已收货", "success")}
                </div>
                <div class="mobile-info-box">
                  <div class="info-line"><span>商品名称</span><span>${escapeHtml(productSummary(request))}</span></div>
                  <div class="info-line"><span>返厂件数</span><span>${qtyTotal(request)}</span></div>
                  <div class="info-line"><span>供应商</span><span>${escapeHtml(request.supplier)}</span></div>
                  <div class="info-line"><span>物流单号</span><span>${escapeHtml(logisticsSummary(request))}</span></div>
                  <div class="info-line"><span>最新轨迹</span><span>${escapeHtml(latestTraceText(request))}</span></div>
                  <div class="info-line"><span>收货时间</span><span>${escapeHtml(request.receive?.time || request.receiveTime || "-")}</span></div>
                  <div class="info-line"><span>来源订单号</span><span>${escapeHtml(sourceOrderText(request.products[0] || {}))}</span></div>
                  <div class="info-line"><span>退款金额</span><span>${money(amountTotal(request))}</span></div>
                </div>
                <div class="status-cluster">
                  <button class="mini-btn" type="button" data-action="open-app-detail" data-id="${request.id}">查看详情</button>
                  <button class="mini-btn" type="button" data-action="open-logistics-view" data-id="${request.id}">查看物流</button>
                  <button class="mini-btn" type="button" data-action="open-receive-view" data-id="${request.id}">查看收货记录</button>
                </div>
              </article>
            `
          )
          .join("")
      : renderAppEmpty(baseDone.length ? "未搜索到匹配已完成返厂单" : "暂无已完成返厂记录");
    return `<div class="phone-content no-bottom">${cards}${done.length ? '<div class="end-text">没有更多了</div>' : ""}</div>`;
  }

  function renderAppEmpty(label) {
    return `
      <div class="empty-state">
        <div class="empty-illustration"></div>
        <div>${escapeHtml(label)}</div>
      </div>
    `;
  }

  function renderAdmin() {
    const rows = filteredAdminRequests();
    return `
      <div class="admin-shell">
        <div class="admin-topbar">
          <div class="admin-logo"><span class="logo-dot"></span><span>百货直播</span></div>
          <div class="admin-main-nav">
            <span>商城</span><span class="active">门店</span><span>分销</span><span>直播</span><span>财务</span>
          </div>
          <div class="admin-user"><span>线路分组</span><span>全部门店数据</span><strong>小林</strong></div>
        </div>
        <div class="admin-body">
          <aside class="admin-sidebar">
            ${sideItem("门店管理")}
            ${sideItem("店员店长")}
            ${sideItem("门店物流")}
            ${sideItem("门店退货物流", true)}
            ${sideItem("经销商管理")}
            ${sideItem("库存管理")}
          </aside>
          <section class="admin-content">
            <div class="admin-title-row">
              <div>
                <h2>门店退货返厂</h2>
                <p class="admin-subtitle">后台只展示门店已提交审核的返厂单，不展示 APP「待返厂」和「已锁定」草稿。</p>
              </div>
              <div class="package-actions">
                <button class="admin-btn ghost" type="button" data-action="reset-demo">刷新</button>
                <button class="admin-btn" type="button">导出</button>
              </div>
            </div>
            <div class="admin-tabs">
              ${adminTab("待审核")}
              ${adminTab("审核通过")}
              ${adminTab("已驳回")}
              ${adminTab("待收货")}
              ${adminTab("已收货")}
            </div>
            <div class="filter-row">
              <label class="filter-field">门店名称 <input type="text" placeholder="请输入门店名或ID" value="${escapeHtml(ui.adminSearch)}" data-action="admin-search" /></label>
              <label class="filter-field">创建时间 <input type="text" value="开始时间  -  结束时间" readonly /></label>
              <label class="filter-field">供应商 <select><option>全部供应商</option><option>供应商 A</option><option>供应商 B</option><option>供应商 C</option></select></label>
            </div>
            <div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th style="width:122px;">返厂单号</th>
                    <th style="width:120px;">门店名称 / ID</th>
                    <th style="width:120px;">店长姓名 / 电话</th>
                    <th style="width:90px;">供应商</th>
                    <th style="width:150px;">退货商品</th>
                    <th style="width:86px;">返厂件数</th>
                    <th style="width:92px;">申请金额</th>
                    <th style="width:150px;">物流信息</th>
                    <th style="width:112px;">状态</th>
                    <th style="width:150px;">时间节点</th>
                    <th style="width:136px;">物流修改状态</th>
                    <th style="width:210px;">操作</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map(renderAdminRow).join("") || `<tr><td colspan="12" style="text-align:center;color:#8b93a1;">暂无数据</td></tr>`}
                </tbody>
              </table>
            </div>
            <div class="admin-pagination">共${rows.length}条记录 <span class="tag blue">1</span> 30/页 跳至 1 页</div>
          </section>
        </div>
      </div>
    `;
  }

  function sideItem(label, active) {
    return `<div class="side-item ${active ? "active" : ""}"><span class="side-icon"></span><span>${label}</span></div>`;
  }

  function adminTab(label) {
    const key = adminRequirementKey(label);
    const doc = requirementDocs.admin[key];
    return `
      <div class="admin-tab-wrap">
        <button class="admin-tab ${ui.adminFilter === label ? "active" : ""}" type="button" data-action="admin-filter" data-filter="${label}">${label}</button>
        <button class="requirement-badge admin-badge" type="button" data-action="open-requirement" data-surface="admin" data-key="${key}" aria-label="查看${label}说明">${doc.no}</button>
      </div>
    `;
  }

  function adminRequirementKey(label) {
    const map = {
      待审核: "pendingAudit",
      审核通过: "approved",
      已驳回: "rejected",
      待收货: "receiving",
      已收货: "received",
    };
    return map[label] || "pendingAudit";
  }

  function filteredAdminRequests() {
    return state.requests.filter((request) => {
      if (!request.submittedToPlatform) return false;
      const keyword = ui.adminSearch.trim();
      const matchesKeyword =
        !keyword ||
        [request.id, request.storeName, request.storeId, request.managerName, request.managerPhone, request.supplier]
          .filter(Boolean)
          .some((value) => value.includes(keyword));
      if (!matchesKeyword) return false;
      if (ui.adminFilter === "审核通过") return request.auditStatus === "审核通过" && request.receiveStatus === "待收货";
      return platformStatus(request) === ui.adminFilter;
    });
  }

  function adminDisplayStatus(request) {
    if (ui.adminFilter === "审核通过" && request.auditStatus === "审核通过" && request.receiveStatus === "待收货") return "审核通过";
    return platformStatus(request);
  }

  function renderAdminRow(request) {
    const status = adminDisplayStatus(request);
    return `
      <tr>
        <td>${escapeHtml(request.id)}</td>
        <td>${escapeHtml(request.storeName)}<br>ID:${escapeHtml(request.storeId)}</td>
        <td>${escapeHtml(request.managerName)}<br>${escapeHtml(request.managerPhone)}</td>
        <td>${escapeHtml(request.supplier)}</td>
        <td>${escapeHtml(productSummary(request))}</td>
        <td>${qtyTotal(request)}</td>
        <td>${money(amountTotal(request))}</td>
        <td>${renderAdminLogisticsCell(request)}</td>
        <td>${tag(status || "-")}</td>
        <td>${renderAdminTimeCell(request, status)}</td>
        <td>${renderAdminLogisticsModifyCell(request)}</td>
        <td><div class="ops">${renderAdminOps(request, status)}</div></td>
      </tr>
    `;
  }

  function renderAdminLogisticsCell(request) {
    if (request.logisticsStatus !== "已填写") return "物流未填写";
    return `物流公司：${escapeHtml(packageCompanies(request))}<br>物流单号：${escapeHtml(packageNumbers(request))}<br>包裹数量：${request.packages.length}<br>最新轨迹：${escapeHtml(latestTraceText(request))}`;
  }

  function renderAdminTimeCell(request, statusOverride) {
    const status = statusOverride || platformStatus(request);
    if (status === "待审核") return `提交时间：${escapeHtml(request.submitTime || "-")}`;
    if (status === "审核通过") return `审核通过：${escapeHtml(request.approvedTime || "-")}`;
    if (status === "已驳回") return `驳回时间：${escapeHtml(request.rejectTime || "-")}`;
    if (status === "待收货") return `审核通过：${escapeHtml(request.approvedTime || "-")}`;
    return `收货时间：${escapeHtml(request.receive?.time || request.receiveTime || "-")}`;
  }

  function renderAdminLogisticsModifyCell(request) {
    if (!request.logisticsModified) return `${tag("未修改", "neutral")}<br><span class="inline-note">最近修改：-</span>`;
    return `${tag("物流已修改", "blue")}<br><span class="inline-note">最近修改：${escapeHtml(request.logisticsModifiedAt || "-")}</span>`;
  }

  function renderAdminOps(request, status) {
    const ops = [`<button class="link-btn" type="button" data-action="open-admin-detail" data-id="${request.id}">查看详情</button>`];
    if (status === "待审核") {
      ops.push(`<button class="link-btn" type="button" data-action="open-audit" data-id="${request.id}">审核</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-admin-logistics" data-id="${request.id}">查看物流</button>`);
    }
    if (status === "审核通过") {
      ops.push(`<button class="link-btn" type="button" data-action="open-admin-audit-record" data-id="${request.id}">查看审核记录</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-admin-logistics" data-id="${request.id}">查看物流</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-logistics-logs" data-id="${request.id}">查看物流修改记录</button>`);
    }
    if (status === "已驳回") {
      ops.push(`<button class="link-btn danger" type="button" data-action="open-admin-reject" data-id="${request.id}">查看驳回原因</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-admin-resubmit-record" data-id="${request.id}">查看重新提交记录</button>`);
    }
    if (status === "待收货") {
      ops.push(`<button class="link-btn" type="button" data-action="open-admin-logistics" data-id="${request.id}">查看物流</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-logistics-logs" data-id="${request.id}">查看物流修改记录</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-supplier-receive" data-id="${request.id}">供应商确认收货</button>`);
    }
    if (status === "已收货") {
      ops.push(`<button class="link-btn" type="button" data-action="open-admin-logistics" data-id="${request.id}">查看物流</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-receive-view" data-id="${request.id}">查看收货记录</button>`);
      ops.push(`<button class="link-btn" type="button" data-action="open-logistics-logs" data-id="${request.id}">查看物流修改记录</button>`);
    }
    return ops.join("");
  }

  function renderModal() {
    const root = document.getElementById("modalRoot");
    if (!ui.modal) {
      root.innerHTML = "";
      return;
    }
    if (ui.modal.kind === "app" && ui.modal.type === "draft-options") {
      root.innerHTML = renderDraftOptionsPage();
      return;
    }
    if (ui.modal.kind === "requirement") {
      root.innerHTML = renderRequirementModal(ui.modal.surface, ui.modal.key);
      return;
    }
    const request = state.requests.find((item) => item.id === ui.modal.id);
    if (!request) {
      root.innerHTML = "";
      ui.modal = null;
      return;
    }
    if (ui.modal.kind === "app") {
      root.innerHTML = renderAppModal(request);
      return;
    }
    root.innerHTML = renderAdminModal(request);
  }

  function renderAppModal(request) {
    if (ui.modal.type === "detail") return renderAppDetailPage(request);
    if (ui.modal.type === "logistics-view") return renderAppLogisticsViewPage(request);
    if (ui.modal.type === "logistics-edit") return renderAppLogisticsEditPage(request);
    if (ui.modal.type === "reject-reason") return renderAppRejectReasonPage(request);
    if (ui.modal.type === "resubmit") return renderAppResubmitPage(request);
    if (ui.modal.type === "receive-view") return renderAppReceivePage(request);
    return "";
  }

  function renderAppPage(title, body, foot) {
    return `
      <div class="app-action-backdrop">
        <div class="app-action-panel">
          <div class="app-action-nav">
            <button class="app-back-btn" type="button" data-action="close-modal"></button>
            <strong>${escapeHtml(title)}</strong>
            <button class="app-close-text" type="button" data-action="close-modal">关闭</button>
          </div>
          <div class="app-action-content">${body}</div>
          ${foot ? `<div class="app-action-foot">${foot}</div>` : ""}
        </div>
      </div>
    `;
  }

  function renderDraftOptionsPage() {
    const selected = selectedPendingItems();
    const groups = selectedPendingGroups();
    const body = `
      <section class="app-section-card">
        <h4>已选商品汇总</h4>
        <p class="inline-note">同一供应商、同一商品会合并成一条返厂商品明细，后续按汇总数量填写物流。</p>
      </section>
      ${Object.entries(groups)
        .map(([supplier, items]) => {
          const products = aggregatePendingItems(items);
          return `
            <section class="app-section-card">
              <h4>${escapeHtml(supplier)}</h4>
              ${products
                .map(
                  (item) => `
                    <div class="mobile-list-row">
                      <div>
                        <strong>${escapeHtml(item.productName)}</strong>
                        <span>来源订单 ${escapeHtml(sourceOrderText(item))}</span>
                      </div>
                      <em>${item.applyQty} 件</em>
                    </div>
                  `
                )
                .join("")}
            </section>
          `;
        })
        .join("")}
    `;
    const foot = `
      <div class="option-action-list">
        <button class="primary-pill full" type="button" data-action="confirm-generate" data-mode="lock">① 确定后先锁定</button>
        <button class="secondary-pill full" type="button" data-action="confirm-generate" data-mode="submit">② 确定后提交至平台审核</button>
        <button class="secondary-pill full" type="button" data-action="confirm-generate" data-mode="logistics">③ 确定后填写物流信息</button>
      </div>
    `;
    return renderAppPage("生成返厂单", body, foot);
  }

  function renderAppDetailPage(request) {
    const body = `
      ${renderMobileInfoCard("返厂单信息", [
        ["返厂单号", request.id],
        ["门店", request.storeName],
        ["供应商", request.supplier],
        ["APP 状态", appStatus(request)],
        ["物流状态", request.logisticsStatus],
        ["收货状态", request.receiveStatus],
      ])}
      ${renderMobileProductCard(request, false)}
      ${renderMobileInfoCard("操作记录", (request.logs || []).map((item) => ["记录", item]))}
    `;
    return renderAppPage("查看详情", body, `<button class="primary-pill full" type="button" data-action="close-modal">知道了</button>`);
  }

  function renderAppLogisticsViewPage(request) {
    const body = `
      ${renderMobileInfoCard("返厂单信息", [
        ["返厂单号", request.id],
        ["门店", request.storeName],
        ["供应商", request.supplier],
        ["物流状态", request.logisticsStatus],
        ["收货状态", request.receiveStatus],
        ["最新轨迹", latestTraceText(request)],
      ])}
      ${renderMobilePackages(request, request.packages || [], false, "view")}
      ${renderMobileLogisticsTracks(request)}
      ${request.logisticsModified ? renderMobileLogisticsLogs(request) : ""}
    `;
    return renderAppPage("查看物流", body, `<button class="primary-pill full" type="button" data-action="close-modal">关闭</button>`);
  }

  function renderAppLogisticsEditPage(request) {
    const mode = ui.modal.mode || "fill";
    const fullEdit = mode === "fill" || mode === "modify-full";
    if (!ui.logisticsDraft.length) ui.logisticsDraft = clone(request.packages?.length ? request.packages : [emptyPackage(request, 1)]);
    const title = mode === "fill" ? "填写物流" : "修改物流";
    const body = `
      ${renderMobileInfoCard("返厂单信息", [
        ["返厂单号", request.id],
        ["门店", request.storeName],
        ["供应商", request.supplier],
        ["状态", appStatus(request)],
      ])}
      ${renderMobileProductCard(request, false)}
      ${fullEdit ? renderPackageProgress(request, ui.logisticsDraft) : `<div class="risk-tip">${text.submittedLogisticsTip}</div>`}
      <div class="app-section-head">
        <strong>包裹信息</strong>
        ${fullEdit ? `<button class="mini-btn" type="button" data-action="add-package">新增包裹</button>` : ""}
      </div>
      ${renderMobilePackages(request, ui.logisticsDraft, true, fullEdit ? "full" : "basic")}
      ${mode !== "fill" ? renderModifyReasonField() : ""}
    `;
    const foot = `<button class="primary-pill full" type="button" data-action="save-logistics" data-id="${request.id}">${mode === "fill" ? "保存物流" : "保存修改"}</button>`;
    return renderAppPage(title, body, foot);
  }

  function renderAppRejectReasonPage(request) {
    const body = `
      ${renderMobileInfoCard("驳回信息", [
        ["返厂单号", request.id],
        ["驳回时间", request.rejectTime || "-"],
        ["驳回原因", request.rejectedReason || "-"],
        ["申请次数", Number(request.applicationAttempts || 1)],
      ])}
      ${renderRejectionHistoryMobile(request)}
    `;
    const foot = `<button class="primary-pill full" type="button" data-action="open-resubmit" data-id="${request.id}">重新提交</button>`;
    return renderAppPage("查看驳回原因", body, foot);
  }

  function renderAppResubmitPage(request) {
    if (!ui.resubmitDraft || ui.resubmitDraft.id !== request.id) {
      ui.resubmitDraft = {
        id: request.id,
        products: clone(request.products),
        packages: clone(request.packages?.length ? request.packages : [emptyPackage(request, 1)]),
        remark: request.applyRemark || "",
      };
    }
    const draftRequest = { ...request, products: ui.resubmitDraft.products };
    const body = `
      <div class="risk-tip">上次驳回原因：${escapeHtml(request.rejectedReason || "-")}</div>
      ${renderMobileInfoCard("返厂单信息", [
        ["返厂单号", request.id],
        ["供应商", request.supplier],
        ["申请次数", Number(request.applicationAttempts || 1)],
      ])}
      ${renderMobileProductCard(draftRequest, true)}
      ${renderPackageProgress(draftRequest, ui.resubmitDraft.packages)}
      <div class="app-section-head"><strong>物流信息</strong><button class="mini-btn" type="button" data-action="add-resubmit-package">新增包裹</button></div>
      ${renderMobilePackages(draftRequest, ui.resubmitDraft.packages, true, "resubmit")}
      <label class="mobile-field">门店备注
        <textarea data-resubmit-remark>${escapeHtml(ui.resubmitDraft.remark)}</textarea>
      </label>
    `;
    const foot = `<button class="primary-pill full" type="button" data-action="submit-resubmit" data-id="${request.id}">提交审核</button>`;
    return renderAppPage("重新提交", body, foot);
  }

  function renderAppReceivePage(request) {
    const summaries = request.receive?.summaries || buildReceiveSummary(request, null);
    const body = `
      ${renderMobileInfoCard("收货信息", [
        ["返厂单号", request.id],
        ["收货状态", request.receiveStatus],
        ["收货时间", request.receive?.time || request.receiveTime || "-"],
        ["收货凭证", request.receive?.voucher || "-"],
        ["备注", request.receive?.remark || "-"],
      ])}
      <section class="app-section-card">
        <h4>商品汇总</h4>
        ${summaries
          .map(
            (item) => `
              <div class="mobile-list-row">
                <strong>${escapeHtml(item.productName)}</strong>
                <span>申请 ${item.applyQty} / 寄回 ${item.sentQty} / 实收 ${item.receivedQty}</span>
              </div>
            `
          )
          .join("")}
      </section>
    `;
    return renderAppPage("查看收货记录", body, `<button class="primary-pill full" type="button" data-action="close-modal">关闭</button>`);
  }

  function renderMobileInfoCard(title, rows) {
    return `
      <section class="app-section-card">
        <h4>${escapeHtml(title)}</h4>
        ${rows.map(([label, value]) => `<div class="mobile-info-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("")}
      </section>
    `;
  }

  function renderMobileProductCard(request, editable) {
    return `
      <section class="app-section-card">
        <h4>商品明细</h4>
        ${request.products
          .map(
            (item, index) => `
              <div class="mobile-list-row">
                <div>
                  <strong>${escapeHtml(item.productName)}</strong>
                  <span>来源订单 ${escapeHtml(sourceOrderText(item))}</span>
                </div>
                ${
                  editable
                    ? `<input class="mobile-number" type="number" min="1" step="1" value="${item.applyQty}" data-resubmit-product-qty data-index="${index}" />`
                    : `<em>${item.applyQty} 件</em>`
                }
              </div>
            `
          )
          .join("")}
      </section>
    `;
  }

  function renderPackageProgress(request, packages) {
    const totals = packageTotals(packages);
    return `
      <section class="app-section-card">
        <h4>包裹数量校验</h4>
        ${request.products
          .map((item) => {
            const assigned = Number(totals[item.skuId] || 0);
            const percent = Math.min(100, (assigned / Number(item.applyQty || 1)) * 100);
            return `
              <div class="progress-row">
                <span>${escapeHtml(item.productName)}</span>
                <strong>${assigned} / ${item.applyQty}</strong>
                <div class="progress-bar"><div class="progress-fill" style="width:${percent}%;"></div></div>
              </div>
            `;
          })
          .join("")}
      </section>
    `;
  }

  function renderMobilePackages(request, packages, editable, mode) {
    if (!packages.length) return `<section class="app-section-card"><p class="inline-note">暂无包裹信息。</p></section>`;
    return packages
      .map((pkg, pkgIndex) => {
        const baseEditable = editable;
        const itemEditable = editable && (mode === "full" || mode === "resubmit");
        return `
          <section class="app-section-card mobile-package" data-package-index="${pkgIndex}">
            <div class="app-section-head">
              <strong>包裹 ${pkgIndex + 1}</strong>
              ${
                itemEditable
                  ? `<span>
                      <button class="mini-btn" type="button" data-action="copy-prev-company" data-index="${pkgIndex}">复制上个物流公司</button>
                      <button class="mini-btn" type="button" data-action="${mode === "resubmit" ? "remove-resubmit-package" : "remove-package"}" data-index="${pkgIndex}" ${packages.length <= 1 ? "disabled" : ""}>删除</button>
                    </span>`
                  : ""
              }
            </div>
            ${renderMobilePackageFields(pkg, pkgIndex, baseEditable)}
            <div class="mobile-package-items">
              <h5>包裹商品</h5>
              ${request.products
                .map((item) => {
                  const pkgItem = (pkg.items || []).find((row) => row.skuId === item.skuId) || { qty: 0 };
                  return `
                    <div class="mobile-list-row ${itemEditable ? "" : "readonly-row"}">
                      <div>
                        <strong>${escapeHtml(item.productName)}</strong>
                        <span>返厂数量 ${item.applyQty}</span>
                      </div>
                      ${
                        itemEditable
                          ? `<input class="mobile-number" type="number" min="0" step="1" value="${Number(pkgItem.qty || 0)}" data-draft-item data-index="${pkgIndex}" data-sku="${item.skuId}" />`
                          : `<em>${Number(pkgItem.qty || 0)}</em>`
                      }
                    </div>
                  `;
                })
                .join("")}
            </div>
          </section>
        `;
      })
      .join("");
  }

  function renderMobileLogisticsTracks(request) {
    if (!request.packages?.length) return "";
    return `
      <section class="app-section-card">
        <h4>物流轨迹</h4>
        ${request.packages
          .map((pkg, index) => {
            const traces = packageTraceList(request, pkg);
            return `
              <div class="mobile-track-package">
                <div class="track-package-title">包裹 ${index + 1} ${escapeHtml(pkg.company || "-")} ${escapeHtml(pkg.trackingNo || "-")}</div>
                ${
                  traces.length
                    ? `<div class="track-list">${traces.map((trace, traceIndex) => renderTrackItem(trace, traceIndex === traces.length - 1)).join("")}</div>`
                    : `<p class="inline-note">暂无物流轨迹。</p>`
                }
              </div>
            `;
          })
          .join("")}
      </section>
    `;
  }

  function renderMobilePackageFields(pkg, pkgIndex, editable) {
    if (!editable) {
      return `
        <div class="mobile-info-row"><span>物流公司</span><strong>${escapeHtml(pkg.company || "-")}</strong></div>
        <div class="mobile-info-row"><span>物流单号</span><strong>${escapeHtml(pkg.trackingNo || "-")}</strong></div>
        <div class="mobile-info-row"><span>运费</span><strong>${money(pkg.freight)}</strong></div>
        <div class="mobile-info-row"><span>物流凭证</span><strong>${escapeHtml(pkg.voucher || "-")}</strong></div>
        <div class="mobile-info-row"><span>备注</span><strong>${escapeHtml(pkg.remark || "-")}</strong></div>
      `;
    }
    return `
      <label class="mobile-field">物流公司
        <input type="text" value="${escapeHtml(pkg.company || "")}" data-draft-field="company" data-index="${pkgIndex}" placeholder="例如：顺丰" />
      </label>
      <label class="mobile-field">物流单号
        <input type="text" value="${escapeHtml(pkg.trackingNo || "")}" data-draft-field="trackingNo" data-index="${pkgIndex}" placeholder="例如：SF123456" />
      </label>
      <label class="mobile-field">运费
        <input type="number" min="0" step="0.01" value="${escapeHtml(pkg.freight || "")}" data-draft-field="freight" data-index="${pkgIndex}" />
      </label>
      <label class="mobile-field">物流凭证
        <input type="text" value="${escapeHtml(pkg.voucher || "")}" data-draft-field="voucher" data-index="${pkgIndex}" placeholder="上传凭证占位" />
      </label>
      <label class="mobile-field">备注
        <input type="text" value="${escapeHtml(pkg.remark || "")}" data-draft-field="remark" data-index="${pkgIndex}" />
      </label>
    `;
  }

  function renderModifyReasonField() {
    return `
      <label class="mobile-field">修改原因
        <select data-logistics-modify-reason>
          <option>物流单号填写错误</option>
          <option>快递公司选择错误</option>
          <option>凭证上传错误</option>
          <option>门店重新寄出</option>
          <option>其他</option>
        </select>
      </label>
    `;
  }

  function renderMobileLogisticsLogs(request) {
    return `
      <section class="app-section-card">
        <h4>物流修改记录</h4>
        ${(request.logisticsLogs || [])
          .map(
            (log) => `
              <div class="mobile-list-row vertical">
                <strong>${escapeHtml(log.time)} ${escapeHtml(log.operator)} 修改物流</strong>
                <span>${escapeHtml(log.beforeCompany)} ${escapeHtml(log.beforeTrackingNo)} → ${escapeHtml(log.afterCompany)} ${escapeHtml(log.afterTrackingNo)}</span>
                <span>原因：${escapeHtml(log.reason || "-")}</span>
              </div>
            `
          )
          .join("")}
      </section>
    `;
  }

  function renderRejectionHistoryMobile(request) {
    const history = request.rejectionHistory || [];
    return `
      <section class="app-section-card">
        <h4>历史驳回记录</h4>
        ${
          history.length
            ? history
                .map(
                  (item) => `
                    <div class="mobile-list-row vertical">
                      <strong>第 ${Number(item.attempt || 1)} 次</strong>
                      <span>${escapeHtml(item.time || "-")}</span>
                      <span>${escapeHtml(item.reason || "-")}</span>
                    </div>
                  `
                )
                .join("")
            : '<p class="inline-note">暂无历史记录。</p>'
        }
      </section>
    `;
  }

  function renderAdminModal(request) {
    if (ui.modal.type === "admin-detail") return renderAdminDetailModal(request);
    if (ui.modal.type === "audit") return renderAuditModal(request);
    if (ui.modal.type === "admin-logistics") return renderAdminLogisticsModal(request);
    if (ui.modal.type === "supplier-receive") return renderSupplierReceiveModal(request);
    if (ui.modal.type === "receive-view") return renderReceiveViewModal(request);
    if (ui.modal.type === "logistics-logs") return renderLogisticsLogsModal(request);
    if (ui.modal.type === "admin-reject") return renderAdminRejectModal(request);
    if (ui.modal.type === "admin-resubmit-record") return renderAdminResubmitRecordModal(request);
    if (ui.modal.type === "admin-audit-record") return renderAdminAuditRecordModal(request);
    return "";
  }

  function renderBaseModal(title, body, foot, options = {}) {
    return `
      <div class="modal-backdrop">
        <div class="modal-panel ${options.wide ? "wide" : ""}">
          <div class="modal-head">
            <h3>${escapeHtml(title)}</h3>
            <button class="modal-close" type="button" data-action="close-modal">×</button>
          </div>
          <div class="modal-body">${body}</div>
          ${foot ? `<div class="modal-foot">${foot}</div>` : ""}
        </div>
      </div>
    `;
  }

  function getRequirementDoc(surface, key) {
    return requirementDocs[surface]?.[key] || requirementDocs.app.pending;
  }

  function renderRequirementModal(surface, key) {
    const doc = getRequirementDoc(surface, key);
    const surfaceLabel = surface === "admin" ? "后台端" : "APP 端";
    const body = `
      <div class="requirement-source">来源：退货返厂流程优化需求说明.md</div>
      <section class="requirement-section">
        <h4>说明</h4>
        <div class="requirement-block-title">【页面说明】</div>
        <p>${escapeHtml(doc.summary)}</p>
      </section>
      ${doc.sections
        .map(
          ([heading, items]) => `
            <section class="requirement-section">
              <div class="requirement-block-title">【${escapeHtml(heading)}】</div>
              ${renderRequirementItems(items)}
            </section>
          `
        )
        .join("")}
    `;
    return `
      <article class="requirement-panel ${surface === "app" ? "mobile-doc" : "admin-doc"}">
        <div class="requirement-head" data-drag-requirement>
          <span class="requirement-no">${doc.no}</span>
          <strong>${escapeHtml(surfaceLabel)} · ${escapeHtml(doc.title)}</strong>
          <button class="requirement-close" type="button" data-action="close-modal">×</button>
        </div>
        <div class="requirement-body">${body}</div>
      </article>
    `;
  }

  function renderRequirementItems(items) {
    if (!items?.length) return "";
    if (items.length === 1 && items[0].includes("->")) {
      return `<div class="requirement-flow">${escapeHtml(items[0]).replaceAll(" -&gt; ", "<br>→ ")}</div>`;
    }
    return `<ol class="requirement-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`;
  }

  function renderAdminDetailModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="section-title">商品明细</div>
      ${renderProductsTable(request)}
      <div class="section-title">物流包裹</div>
      ${renderAdminPackagesTable(request)}
      <div class="section-title">状态拆分</div>
      <div class="detail-grid">
        ${detailItem("APP 状态", appStatus(request))}
        ${detailItem("后台状态", platformStatus(request) || "后台不可见")}
        ${detailItem("审核状态", request.auditStatus)}
        ${detailItem("物流状态", request.logisticsStatus)}
        ${detailItem("供应商收货状态", request.receiveStatus)}
        ${detailItem("申请次数", Number(request.applicationAttempts || 1))}
      </div>
      <div class="section-title">操作日志</div>
      ${renderLogList(request.logs)}
    `;
    return renderBaseModal("返厂单详情", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderAuditModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="section-title">商品明细</div>
      ${renderProductsTable(request)}
      <div class="section-title">物流包裹信息</div>
      ${renderAdminPackagesTable(request)}
      <div class="section-title">物流修改记录</div>
      ${renderLogisticsLogsContent(request)}
      <div class="section-title">审核操作</div>
      <label class="form-field">审核驳回原因
        <textarea id="rejectReason" placeholder="审核驳回时必填，例如：返厂数量与退货明细不一致。"></textarea>
      </label>
    `;
    const foot = `
      <button class="modal-btn" type="button" data-action="close-modal">取消</button>
      <button class="modal-btn danger" type="button" data-action="audit-reject" data-id="${request.id}">审核驳回</button>
      <button class="modal-btn primary" type="button" data-action="audit-pass" data-id="${request.id}">审核通过</button>
    `;
    return renderBaseModal("平台审核返厂单", body, foot, { wide: true });
  }

  function renderAdminLogisticsModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="section-title">物流包裹</div>
      ${renderAdminPackagesTable(request)}
      <div class="section-title">物流轨迹</div>
      ${renderAdminLogisticsTracks(request)}
      ${request.logisticsModified ? `<div class="risk-tip">物流已修改，最近修改时间：${escapeHtml(request.logisticsModifiedAt || "-")}</div>` : ""}
      <div class="section-title">物流修改记录</div>
      ${renderLogisticsLogsContent(request)}
    `;
    return renderBaseModal("查看物流", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderSupplierReceiveModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="section-title">收货确认</div>
      <table class="plain-table">
        <thead>
          <tr>
            <th>商品</th>
            <th>申请返厂数量</th>
            <th>门店寄回数量</th>
            <th>供应商实收数量</th>
          </tr>
        </thead>
        <tbody>
          ${request.products
            .map((item) => {
              const sent = Number(packageTotals(request.packages)[item.skuId] || 0);
              return `
                <tr>
                  <td>${escapeHtml(item.productName)}</td>
                  <td>${item.applyQty}</td>
                  <td>${sent}</td>
                  <td><input class="receive-input" type="number" min="0" step="1" value="${item.applyQty}" data-receive-qty data-sku="${item.skuId}" /></td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
      <div class="form-grid" style="margin-top:12px;">
        <label class="form-field">收货凭证 <input id="receiveVoucher" value="收货凭证照片" /></label>
        <label class="form-field">备注 <input id="receiveRemark" value="实收数量与申请数量一致" /></label>
      </div>
      <p class="inline-note">本轮原型暂不重点做异常流，实收数量必须等于申请返厂数量才能确认收货。</p>
    `;
    const foot = `
      <button class="modal-btn" type="button" data-action="close-modal">取消</button>
      <button class="modal-btn primary" type="button" data-action="submit-receive" data-id="${request.id}">确认收货</button>
    `;
    return renderBaseModal("供应商确认收货", body, foot, { wide: true });
  }

  function renderReceiveViewModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="section-title">收货记录</div>
      ${renderReceiveSummaryTable(request.receive?.summaries || buildReceiveSummary(request, null))}
    `;
    return renderBaseModal("查看收货记录", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderLogisticsLogsModal(request) {
    const body = renderLogisticsLogsContent(request);
    return renderBaseModal("物流修改记录", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderAdminRejectModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="risk-tip">驳回原因：${escapeHtml(request.rejectedReason || "-")}</div>
      ${renderRejectionHistoryTable(request)}
    `;
    return renderBaseModal("查看驳回原因", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderAdminResubmitRecordModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      ${renderRejectionHistoryTable(request)}
      <div class="section-title">操作日志</div>
      ${renderLogList(request.logs)}
    `;
    return renderBaseModal("查看重新提交记录", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderAdminAuditRecordModal(request) {
    const body = `
      ${renderRequestInfoGrid(request)}
      <div class="section-title">审核记录</div>
      ${renderLogList((request.logs || []).filter((item) => item.includes("审核")))}
    `;
    return renderBaseModal("查看审核记录", body, `<button class="modal-btn" type="button" data-action="close-modal">关闭</button>`, { wide: true });
  }

  function renderRequestInfoGrid(request) {
    return `
      <div class="detail-grid">
        ${detailItem("返厂单号", request.id)}
        ${detailItem("门店", `${request.storeName} / ID:${request.storeId}`)}
        ${detailItem("店长信息", `${request.managerName} / ${request.managerPhone}`)}
        ${detailItem("供应商", request.supplier)}
        ${detailItem("返厂件数", `${qtyTotal(request)} 件`)}
        ${detailItem("申请金额", money(amountTotal(request)))}
        ${detailItem("创建时间", request.createTime || "-")}
        ${detailItem("提交审核时间", request.submitTime || "-")}
        ${detailItem("物流单号", logisticsSummary(request))}
        ${detailItem("最新轨迹", latestTraceText(request))}
      </div>
    `;
  }

  function detailItem(label, value) {
    return `
      <div class="detail-item">
        <div class="detail-label">${escapeHtml(label)}</div>
        <div class="detail-value">${escapeHtml(value)}</div>
      </div>
    `;
  }

  function renderProductsTable(request) {
    return `
      <table class="plain-table">
        <thead><tr><th>商品名称</th><th>返厂数量</th><th>来源订单</th><th>退款时间</th><th>退款金额</th></tr></thead>
        <tbody>
          ${request.products
            .map(
              (item) => `
                <tr>
                  <td>${escapeHtml(item.productName)}</td>
                  <td>${item.applyQty}</td>
                  <td>${escapeHtml(sourceOrderText(item))}</td>
                  <td>${escapeHtml(sourceRefundTimeText(item))}</td>
                  <td>${money(item.refundAmount)}</td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  function renderAdminPackagesTable(request) {
    if (!request.packages?.length) return `<p class="inline-note">暂无物流包裹信息。</p>`;
    return `
      <table class="plain-table">
        <thead><tr><th>包裹</th><th>物流公司</th><th>物流单号</th><th>运费</th><th>包裹商品</th><th>凭证 / 备注</th></tr></thead>
        <tbody>
          ${request.packages
            .map(
              (pkg, index) => `
                <tr>
                  <td>包裹 ${index + 1}</td>
                  <td>${escapeHtml(pkg.company || "-")}</td>
                  <td>${escapeHtml(pkg.trackingNo || "-")}</td>
                  <td>${money(pkg.freight)}</td>
                  <td>${(pkg.items || []).filter((item) => Number(item.qty || 0) > 0).map((item) => `${escapeHtml(item.productName)} x ${item.qty}`).join("<br>") || "-"}</td>
                  <td>${escapeHtml(pkg.voucher || "-")}<br>${escapeHtml(pkg.remark || "-")}</td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  function renderAdminLogisticsTracks(request) {
    if (!request.packages?.length) return `<p class="inline-note">暂无物流轨迹。</p>`;
    return `
      <div class="admin-track-grid">
        ${request.packages
          .map((pkg, index) => {
            const traces = packageTraceList(request, pkg);
            return `
              <div class="admin-track-card">
                <div class="track-package-title">包裹 ${index + 1} ${escapeHtml(pkg.company || "-")} ${escapeHtml(pkg.trackingNo || "-")}</div>
                ${
                  traces.length
                    ? `<div class="track-list">${traces.map((trace, traceIndex) => renderTrackItem(trace, traceIndex === traces.length - 1)).join("")}</div>`
                    : `<p class="inline-note">暂无物流轨迹。</p>`
                }
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderTrackItem(trace, latest) {
    return `
      <div class="track-item ${latest ? "latest" : ""}">
        <div class="track-dot"></div>
        <div class="track-content">
          <div class="track-time">${escapeHtml(trace.time || "-")}</div>
          <div class="track-text">${escapeHtml(trace.content || "-")}</div>
          <div class="track-location">${escapeHtml(trace.location || "-")}</div>
        </div>
      </div>
    `;
  }

  function renderLogisticsLogsContent(request) {
    if (!request.logisticsLogs?.length) return `<p class="inline-note">暂无物流修改记录。</p>`;
    return `
      <table class="plain-table">
        <thead>
          <tr>
            <th>操作类型</th><th>操作人</th><th>角色</th><th>时间</th><th>返厂单号</th><th>修改前</th><th>修改后</th><th>运费变化</th><th>修改原因</th><th>收货状态</th><th>来源</th>
          </tr>
        </thead>
        <tbody>
          ${request.logisticsLogs
            .map(
              (log) => `
                <tr>
                  <td>${escapeHtml(log.type)}</td>
                  <td>${escapeHtml(log.operator)}</td>
                  <td>${escapeHtml(log.role)}</td>
                  <td>${escapeHtml(log.time)}</td>
                  <td>${escapeHtml(log.returnNo)}</td>
                  <td>${escapeHtml(log.beforeCompany)}<br>${escapeHtml(log.beforeTrackingNo)}</td>
                  <td>${escapeHtml(log.afterCompany)}<br>${escapeHtml(log.afterTrackingNo)}</td>
                  <td>${money(log.beforeFreight)} → ${money(log.afterFreight)}</td>
                  <td>${escapeHtml(log.reason)}</td>
                  <td>${escapeHtml(log.receiveStatus)}</td>
                  <td>${escapeHtml(log.source)}</td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  function renderRejectionHistoryTable(request) {
    const history = request.rejectionHistory || [];
    if (!history.length) return `<p class="inline-note">暂无驳回记录。</p>`;
    return `
      <div class="section-title">驳回与重新提交记录</div>
      <table class="plain-table">
        <thead><tr><th>申请次数</th><th>驳回时间</th><th>驳回原因</th></tr></thead>
        <tbody>
          ${history.map((item) => `<tr><td>第 ${Number(item.attempt || 1)} 次</td><td>${escapeHtml(item.time || "-")}</td><td>${escapeHtml(item.reason || "-")}</td></tr>`).join("")}
        </tbody>
      </table>
    `;
  }

  function renderLogList(logs) {
    if (!logs?.length) return `<p class="inline-note">暂无操作日志。</p>`;
    return `<ul class="log-list">${logs.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }

  function renderReceiveSummaryTable(summaries) {
    return `
      <table class="plain-table">
        <thead><tr><th>商品</th><th>申请返厂数量</th><th>门店寄回数量</th><th>供应商实收数量</th><th>差异数量</th><th>差异类型</th><th>原因</th></tr></thead>
        <tbody>
          ${summaries
            .map(
              (item) => `
                <tr>
                  <td>${escapeHtml(item.productName)}</td>
                  <td>${item.applyQty}</td>
                  <td>${item.sentQty}</td>
                  <td>${item.receivedQty}</td>
                  <td>${item.diffQty}</td>
                  <td>${escapeHtml(item.diffType)}</td>
                  <td>${escapeHtml(item.reason || "-")}</td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  function emptyPackage(request, seq) {
    return {
      id: `DRAFT-${Date.now()}-${seq}`,
      seq,
      company: "",
      trackingNo: "",
      freight: "",
      voucher: "",
      remark: "",
      items: request.products.map((item) => packageItem(item.skuId, item.productName, 0)),
      traces: [],
    };
  }

  function generateDraft() {
    if (!selectedPendingItems().length) return;
    ui.modal = { kind: "app", type: "draft-options" };
    render();
  }

  function confirmGenerateDraft(mode) {
    const selected = selectedPendingItems();
    if (!selected.length) return;
    const bySupplier = selectedPendingGroups();
    let firstId = "";
    Object.entries(bySupplier).forEach(([supplier, items]) => {
      const id = generateReturnNo();
      if (!firstId) firstId = id;
      const now = nowText();
      const submitted = mode === "submit";
      state.requests.unshift({
        id,
        storeName: "广州天河店",
        storeId: "GZ001",
        managerName: "林",
        managerPhone: "13229424853",
        supplier,
        products: aggregatePendingItems(items),
        sourcePendingItems: clone(items),
        createTime: now,
        submitTime: submitted ? now : "",
        approvedTime: "",
        rejectTime: "",
        receiveTime: "",
        auditStatus: submitted ? "待审核" : "未提交",
        logisticsStatus: "未填写",
        receiveStatus: "待收货",
        returnFactoryStatus: submitted ? "审核中" : "已锁定",
        submittedToPlatform: submitted,
        applicationAttempts: 1,
        applyRemark: submitted ? "门店生成返厂单后直接提交平台审核。" : "门店已生成返厂单，待填写物流。",
        rejectedReason: "",
        rejectionHistory: [],
        packages: [],
        logisticsModified: false,
        logisticsModifiedAt: "",
        logisticsLogs: [],
        receive: null,
        logs: submitted ? [`${now} 门店生成返厂单并提交平台审核`] : [`${now} 门店生成返厂单，商品进入已锁定`],
      });
    });
    state.pendingProducts = state.pendingProducts.filter((item) => !ui.selectedPendingIds.has(item.id));
    ui.selectedPendingIds.clear();
    ui.selectedRequestId = firstId;
    ui.appTab = mode === "submit" ? "reviewing" : "locked";
    ui.adminFilter = mode === "submit" ? "待审核" : ui.adminFilter;
    ui.modal = null;
    persist();
    if (mode === "logistics" && firstId) {
      openLogisticsEdit(firstId, "fill");
      toast(text.createDraft);
      return;
    }
    render();
    toast(mode === "submit" ? "返厂单已生成并提交平台审核。" : text.createDraft);
  }

  function cancelLock(id) {
    const index = state.requests.findIndex((item) => item.id === id);
    if (index < 0) return;
    const request = state.requests[index];
    if (request.submittedToPlatform) return;
    const restoreItems = request.sourcePendingItems?.length ? request.sourcePendingItems : request.products;
    restoreItems.forEach((item) => {
      state.pendingProducts.unshift(
        pendingProduct(
          item.id || `pending-${sourceOrderText(item)}-${Date.now()}-${item.skuId}`,
          item.skuId,
          item.productName,
          item.returnCount || item.applyQty,
          item.refundAmount,
          request.supplier,
          item.orderNo,
          item.refundTime
        )
      );
    });
    state.requests.splice(index, 1);
    ui.selectedRequestId = null;
    ui.appTab = "pending";
    persist();
    render();
    toast(text.cancelLock);
  }

  function submitAudit(id) {
    const request = getRequest(id);
    if (!request) return;
    if (request.logisticsStatus !== "已填写" || !request.packages?.length) {
      toast(text.submitWithoutLogistics);
      return;
    }
    const now = nowText();
    request.submittedToPlatform = true;
    request.auditStatus = "待审核";
    request.returnFactoryStatus = "审核中";
    request.submitTime = now;
    request.logs = request.logs || [];
    request.logs.push(`${now} 门店提交平台审核`);
    appendPackageTrace(request, "返厂单已提交平台审核，物流信息同步至后台", "平台后台", now);
    ui.appTab = "reviewing";
    ui.adminFilter = "待审核";
    ui.selectedRequestId = id;
    persist();
    render();
    toast(text.submitAudit);
  }

  function openLogisticsEdit(id, mode) {
    const request = getRequest(id);
    if (!request) return;
    if (!logisticsEditable(request)) {
      toast(text.receivedLogisticsGuard);
      return;
    }
    ui.logisticsDraft = clone(request.packages?.length ? request.packages : [emptyPackage(request, 1)]);
    ui.modal = { kind: "app", type: "logistics-edit", id, mode: mode || "fill" };
    render();
    if (mode === "modify-basic") toast(text.submittedLogisticsTip);
  }

  function saveLogistics(id) {
    const request = getRequest(id);
    if (!request) return;
    if (!logisticsEditable(request)) {
      toast(text.receivedLogisticsGuard);
      return;
    }
    const before = clone(request.packages || []);
    const mode = ui.modal?.mode || "fill";
    const fullMode = mode === "fill" || mode === "modify-full";
    updateLogisticsDraftFromDom(request, ui.logisticsDraft);
    const validation = validatePackages(request, ui.logisticsDraft, fullMode);
    if (!validation.ok) {
      toast(validation.message);
      return;
    }
    const after = clone(ui.logisticsDraft).map((pkg, index) => ({ ...pkg, seq: index + 1, id: pkg.id || `PKG-${request.id}-${index + 1}` }));
    request.packages = after;
    request.logisticsStatus = "已填写";
    const now = nowText();
    const isModify = before.length > 0 && mode !== "fill";
    if (isModify) {
      const reason = document.querySelector("[data-logistics-modify-reason]")?.value || "物流单号填写错误";
      appendLogisticsLog(request, before, after, reason, now);
      appendPackageTrace(request, `门店修改物流信息：${reason}`, request.storeName, now);
      request.logs.push(`${now} 门店修改物流：${reason}`);
    } else {
      appendPackageTrace(request, "门店已保存物流信息，可提交平台审核", request.storeName, now);
      request.logs.push(`${now} 门店保存物流信息`);
    }
    ui.modal = null;
    ui.logisticsDraft = [];
    persist();
    render();
    toast(isModify ? text.modifyLogistics : text.saveLogistics);
  }

  function updateLogisticsDraftFromDom(request, target) {
    const next = [];
    document.querySelectorAll("[data-package-index]").forEach((panel) => {
      const index = Number(panel.dataset.packageIndex);
      const previous = target[index] || emptyPackage(request, index + 1);
      const pkg = {
        id: previous.id || `DRAFT-${Date.now()}-${index + 1}`,
        seq: index + 1,
        company: panel.querySelector(`[data-draft-field="company"]`)?.value.trim() || "",
        trackingNo: panel.querySelector(`[data-draft-field="trackingNo"]`)?.value.trim() || "",
        freight: Number(panel.querySelector(`[data-draft-field="freight"]`)?.value || 0),
        voucher: panel.querySelector(`[data-draft-field="voucher"]`)?.value.trim() || "",
        remark: panel.querySelector(`[data-draft-field="remark"]`)?.value.trim() || "",
        items: request.products.map((item) => {
          const qtyInput = panel.querySelector(`[data-draft-item][data-sku="${item.skuId}"]`);
          const oldItem = (previous.items || []).find((row) => row.skuId === item.skuId) || { qty: 0 };
          const qty = qtyInput ? Number(qtyInput.value || 0) : Number(oldItem.qty || 0);
          return packageItem(item.skuId, item.productName, qty);
        }),
        traces: Array.isArray(previous.traces) ? previous.traces : [],
      };
      next[index] = pkg;
    });
    target.splice(0, target.length, ...next.filter(Boolean));
  }

  function validatePackages(request, packages, validateQty) {
    for (const pkg of packages) {
      if (!pkg.company.trim()) return { ok: false, message: "物流公司必填。" };
      if (!pkg.trackingNo.trim()) return { ok: false, message: "物流单号必填。" };
    }
    if (!validateQty) return { ok: true };
    const totals = packageTotals(packages);
    for (const item of request.products) {
      const assigned = Number(totals[item.skuId] || 0);
      if (assigned < Number(item.applyQty || 0)) return { ok: false, message: text.logisticsShort };
      if (assigned > Number(item.applyQty || 0)) return { ok: false, message: text.logisticsOver };
    }
    return { ok: true };
  }

  function appendLogisticsLog(request, before, after, reason, time) {
    const beforePkg = before[0] || {};
    const afterPkg = after[0] || {};
    request.logisticsModified = true;
    request.logisticsModifiedAt = time;
    request.logisticsLogs = request.logisticsLogs || [];
    request.logisticsLogs.push(
      logisticsLog({
        time,
        id: request.id,
        beforeCompany: beforePkg.company || "-",
        afterCompany: afterPkg.company || "-",
        beforeTrackingNo: beforePkg.trackingNo || "-",
        afterTrackingNo: afterPkg.trackingNo || "-",
        beforeFreight: Number(beforePkg.freight || 0),
        afterFreight: Number(afterPkg.freight || 0),
        reason,
        receiveStatus: request.receiveStatus,
      })
    );
  }

  function openResubmit(id) {
    const request = getRequest(id);
    if (!request) return;
    ui.resubmitDraft = {
      id,
      products: clone(request.products),
      packages: clone(request.packages?.length ? request.packages : [emptyPackage(request, 1)]),
      remark: request.applyRemark || "",
    };
    ui.modal = { kind: "app", type: "resubmit", id };
    render();
  }

  function updateResubmitDraftFromDom(request) {
    if (!ui.resubmitDraft || ui.resubmitDraft.id !== request.id) return;
    document.querySelectorAll("[data-resubmit-product-qty]").forEach((input) => {
      const index = Number(input.dataset.index);
      if (ui.resubmitDraft.products[index]) ui.resubmitDraft.products[index].applyQty = Number(input.value || 1);
    });
    const draftRequest = { ...request, products: ui.resubmitDraft.products };
    updateLogisticsDraftFromDom(draftRequest, ui.resubmitDraft.packages);
    ui.resubmitDraft.remark = document.querySelector("[data-resubmit-remark]")?.value.trim() || "";
  }

  function submitResubmit(id) {
    const request = getRequest(id);
    if (!request || !ui.resubmitDraft) return;
    updateResubmitDraftFromDom(request);
    const draftRequest = { ...request, products: ui.resubmitDraft.products };
    const validation = validatePackages(draftRequest, ui.resubmitDraft.packages, true);
    if (!validation.ok) {
      toast(validation.message);
      return;
    }
    const now = nowText();
    request.products = clone(ui.resubmitDraft.products);
    request.packages = clone(ui.resubmitDraft.packages);
    request.applyRemark = ui.resubmitDraft.remark;
    request.applicationAttempts = Number(request.applicationAttempts || 1) + 1;
    request.auditStatus = "待审核";
    request.returnFactoryStatus = "审核中";
    request.submittedToPlatform = true;
    request.logisticsStatus = "已填写";
    request.receiveStatus = "待收货";
    request.submitTime = now;
    request.platformStage = "";
    request.logs.push(`${now} 门店重新提交平台审核，第 ${request.applicationAttempts} 次申请`);
    appendPackageTrace(request, "门店重新提交平台审核，物流信息同步至后台", "平台后台", now);
    ui.modal = null;
    ui.resubmitDraft = null;
    ui.appTab = "reviewing";
    ui.adminFilter = "待审核";
    ui.selectedRequestId = id;
    persist();
    render();
    toast(text.resubmit);
  }

  function auditPass(id) {
    const request = getRequest(id);
    if (!request) return;
    const now = nowText();
    request.auditStatus = "审核通过";
    request.returnFactoryStatus = "审核通过";
    request.approvedTime = now;
    request.receiveStatus = "待收货";
    request.platformStage = "待收货";
    request.logs.push(`${now} 平台审核通过`);
    appendPackageTrace(request, "平台审核通过，待供应商确认收货", "平台后台", now);
    ui.modal = null;
    ui.adminFilter = "待收货";
    ui.appTab = "approved";
    ui.selectedRequestId = id;
    persist();
    render();
    toast(text.auditPass);
  }

  function auditReject(id) {
    const request = getRequest(id);
    if (!request) return;
    const reason = document.getElementById("rejectReason")?.value.trim();
    if (!reason) {
      toast("审核驳回必须填写驳回原因。");
      return;
    }
    const now = nowText();
    request.auditStatus = "已驳回";
    request.returnFactoryStatus = "已驳回";
    request.rejectTime = now;
    request.rejectedReason = reason;
    request.rejectionHistory = request.rejectionHistory || [];
    request.rejectionHistory.push({ attempt: request.applicationAttempts || 1, time: now, reason });
    request.logs.push(`${now} 平台审核驳回：${reason}`);
    appendPackageTrace(request, "平台审核驳回，物流待门店复核", "平台后台", now);
    ui.modal = null;
    ui.adminFilter = "已驳回";
    ui.appTab = "rejected";
    ui.selectedRequestId = id;
    persist();
    render();
    toast(text.rejectDone);
  }

  function submitReceive(id) {
    const request = getRequest(id);
    if (!request) return;
    const rows = Array.from(document.querySelectorAll("[data-receive-qty]")).map((input) => ({
      skuId: input.dataset.sku,
      receivedQty: Number(input.value || 0),
    }));
    const summaries = buildReceiveSummary(request, rows);
    const invalid = summaries.some((item) => Number(item.receivedQty) !== Number(item.applyQty));
    if (invalid) {
      toast("本轮原型要求实收数量等于申请返厂数量后才能确认收货。");
      return;
    }
    const now = nowText();
    request.receiveStatus = "已收货";
    request.returnFactoryStatus = "已完成";
    request.receiveTime = now;
    request.receive = {
      time: now,
      voucher: document.getElementById("receiveVoucher")?.value.trim() || "收货凭证照片",
      remark: document.getElementById("receiveRemark")?.value.trim() || "",
      summaries,
    };
    request.logs.push(`${now} 供应商确认收货，返厂单已完成`);
    appendPackageTrace(request, "供应商已确认收货，返厂单完成", request.supplier, now);
    ui.modal = null;
    ui.adminFilter = "已收货";
    ui.appTab = "done";
    ui.selectedRequestId = id;
    persist();
    render();
    toast(text.receiveSuccess);
  }

  function buildReceiveSummary(request, rows) {
    const sent = packageTotals(request.packages || []);
    return request.products.map((product) => {
      const row = rows?.find((item) => item.skuId === product.skuId);
      const receivedQty = row ? Number(row.receivedQty || 0) : Number(product.applyQty || 0);
      const diffQty = receivedQty - Number(product.applyQty || 0);
      return {
        skuId: product.skuId,
        productName: product.productName,
        applyQty: product.applyQty,
        sentQty: Number(sent[product.skuId] || 0),
        receivedQty,
        diffQty,
        diffType: diffQty === 0 ? "无差异" : diffQty > 0 ? "多收" : "少收",
        reason: diffQty === 0 ? "" : "实收数量与申请返厂数量不一致",
      };
    });
  }

  function getRequest(id) {
    return state.requests.find((item) => item.id === id);
  }

  function closeModal() {
    ui.modal = null;
    ui.logisticsDraft = [];
    ui.resubmitDraft = null;
    render();
  }

  function handleClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    const id = target.dataset.id;
    if (action === "focus-app") {
      ui.surface = "app";
      render();
      return;
    }
    if (action === "focus-admin") {
      ui.surface = "admin";
      render();
      return;
    }
    if (action === "reset-demo") {
      window.localStorage.removeItem(STORAGE_KEY);
      state = createSeedState();
      ui.surface = "app";
      ui.appTab = "pending";
      ui.adminFilter = "待审核";
      ui.selectedPendingIds.clear();
      ui.appSearch = "";
      ui.selectedRequestId = null;
      ui.modal = null;
      persist();
      render();
      toast("演示数据已重置。");
      return;
    }
    if (action === "app-tab") {
      ui.appTab = target.dataset.tab;
      ui.selectedRequestId = null;
      render();
      return;
    }
    if (action === "open-requirement") {
      ui.modal = { kind: "requirement", surface: target.dataset.surface, key: target.dataset.key };
      render();
      return;
    }
    if (action === "toggle-pending") {
      if (target.checked) ui.selectedPendingIds.add(target.dataset.id);
      else ui.selectedPendingIds.delete(target.dataset.id);
      render();
      return;
    }
    if (action === "select-request") {
      ui.selectedRequestId = id;
      render();
      return;
    }
    if (action === "generate-draft") {
      generateDraft();
      return;
    }
    if (action === "confirm-generate") {
      confirmGenerateDraft(target.dataset.mode || "lock");
      return;
    }
    if (action === "cancel-lock") {
      cancelLock(id);
      return;
    }
    if (action === "submit-audit") {
      submitAudit(id);
      return;
    }
    if (action === "open-logistics-edit") {
      openLogisticsEdit(id, target.dataset.mode);
      return;
    }
    if (action === "open-logistics-view") {
      ui.modal = { kind: "app", type: "logistics-view", id };
      render();
      return;
    }
    if (action === "open-app-detail") {
      ui.modal = { kind: "app", type: "detail", id };
      render();
      return;
    }
    if (action === "open-reject-reason") {
      ui.modal = { kind: "app", type: "reject-reason", id };
      render();
      return;
    }
    if (action === "open-resubmit") {
      openResubmit(id);
      return;
    }
    if (action === "open-receive-view") {
      const kind = ui.surface === "app" ? "app" : "admin";
      ui.modal = { kind, type: "receive-view", id };
      render();
      return;
    }
    if (action === "close-modal") {
      closeModal();
      return;
    }
    if (action === "save-logistics") {
      saveLogistics(id);
      return;
    }
    if (action === "add-package") {
      const request = getRequest(ui.modal.id);
      if (!request) return;
      updateLogisticsDraftFromDom(request, ui.logisticsDraft);
      ui.logisticsDraft.push(emptyPackage(request, ui.logisticsDraft.length + 1));
      render();
      return;
    }
    if (action === "remove-package") {
      const request = getRequest(ui.modal.id);
      if (!request) return;
      updateLogisticsDraftFromDom(request, ui.logisticsDraft);
      ui.logisticsDraft.splice(Number(target.dataset.index), 1);
      render();
      return;
    }
    if (action === "copy-prev-company") {
      const request = getRequest(ui.modal.id);
      if (!request) return;
      const targetDraft = ui.modal.type === "resubmit" ? ui.resubmitDraft.packages : ui.logisticsDraft;
      updateLogisticsDraftFromDom(ui.modal.type === "resubmit" ? { ...request, products: ui.resubmitDraft.products } : request, targetDraft);
      const index = Number(target.dataset.index);
      if (index > 0 && targetDraft[index]) targetDraft[index].company = targetDraft[index - 1].company;
      render();
      return;
    }
    if (action === "add-resubmit-package") {
      const request = getRequest(ui.modal.id);
      if (!request || !ui.resubmitDraft) return;
      updateResubmitDraftFromDom(request);
      ui.resubmitDraft.packages.push(emptyPackage({ ...request, products: ui.resubmitDraft.products }, ui.resubmitDraft.packages.length + 1));
      render();
      return;
    }
    if (action === "remove-resubmit-package") {
      const request = getRequest(ui.modal.id);
      if (!request || !ui.resubmitDraft) return;
      updateResubmitDraftFromDom(request);
      ui.resubmitDraft.packages.splice(Number(target.dataset.index), 1);
      render();
      return;
    }
    if (action === "submit-resubmit") {
      submitResubmit(id);
      return;
    }
    if (action === "admin-filter") {
      ui.adminFilter = target.dataset.filter;
      render();
      return;
    }
    if (action === "open-admin-detail") {
      ui.modal = { kind: "admin", type: "admin-detail", id };
      render();
      return;
    }
    if (action === "open-audit") {
      ui.modal = { kind: "admin", type: "audit", id };
      render();
      return;
    }
    if (action === "audit-pass") {
      auditPass(id);
      return;
    }
    if (action === "audit-reject") {
      auditReject(id);
      return;
    }
    if (action === "open-admin-logistics") {
      ui.modal = { kind: "admin", type: "admin-logistics", id };
      render();
      return;
    }
    if (action === "open-logistics-logs") {
      ui.modal = { kind: "admin", type: "logistics-logs", id };
      render();
      return;
    }
    if (action === "open-supplier-receive") {
      ui.modal = { kind: "admin", type: "supplier-receive", id };
      render();
      return;
    }
    if (action === "submit-receive") {
      submitReceive(id);
      return;
    }
    if (action === "open-admin-reject") {
      ui.modal = { kind: "admin", type: "admin-reject", id };
      render();
      return;
    }
    if (action === "open-admin-resubmit-record") {
      ui.modal = { kind: "admin", type: "admin-resubmit-record", id };
      render();
      return;
    }
    if (action === "open-admin-audit-record") {
      ui.modal = { kind: "admin", type: "admin-audit-record", id };
      render();
      return;
    }
    if (action === "guard-received-logistics") {
      toast(text.receivedLogisticsGuard);
    }
  }

  function handleInput(event) {
    const target = event.target;
    if (target.matches("[data-action='app-search']")) {
      const cursor = target.selectionStart || target.value.length;
      ui.appSearch = target.value;
      render();
      const search = document.querySelector("[data-action='app-search']");
      if (search) {
        search.focus();
        search.setSelectionRange(cursor, cursor);
      }
      return;
    }
    if (target.matches("[data-action='admin-search']")) {
      ui.adminSearch = target.value;
      render();
    }
  }

  let requirementDrag = null;

  function handlePointerDown(event) {
    const handle = event.target.closest("[data-drag-requirement]");
    if (!handle || event.target.closest("button")) return;
    const panel = handle.closest(".requirement-panel");
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    requirementDrag = {
      panel,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
    panel.classList.add("dragging");
    event.preventDefault();
  }

  function handlePointerMove(event) {
    if (!requirementDrag) return;
    const { panel, offsetX, offsetY } = requirementDrag;
    const rect = panel.getBoundingClientRect();
    const maxX = Math.max(8, window.innerWidth - Math.min(rect.width, window.innerWidth - 16) - 8);
    const maxY = Math.max(8, window.innerHeight - 72);
    const nextX = Math.min(Math.max(8, event.clientX - offsetX), maxX);
    const nextY = Math.min(Math.max(8, event.clientY - offsetY), maxY);
    panel.style.left = `${nextX}px`;
    panel.style.top = `${nextY}px`;
    panel.style.right = "auto";
  }

  function handlePointerUp() {
    if (!requirementDrag) return;
    requirementDrag.panel.classList.remove("dragging");
    requirementDrag = null;
  }

  document.addEventListener("click", handleClick);
  document.addEventListener("input", handleInput);
  document.addEventListener("pointerdown", handlePointerDown);
  document.addEventListener("pointermove", handlePointerMove);
  document.addEventListener("pointerup", handlePointerUp);
  document.addEventListener("pointercancel", handlePointerUp);

  render();
})();
