/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
'use strict'
define(['N/encode', 'N/render', 'N/xml', 'N/query', 'N/currency', 'N/file', 'N/format', 'N/record', 'N/runtime', 'N/search', 'N/url', 'N/ui/serverWidget','./big.min'],
    (encode, render, xml, query, currency, file, format, record, runtime, search, url,ui, Big) => {
        /**
         * Defines the Suitelet script trigger point.
         * @param {Object} scriptContext
         * @param {ServerRequest} scriptContext.request - Incoming request
         * @param {ServerResponse} scriptContext.response - Suitelet response
         * @since 2015.2
         */
        let searchId = 'customsearch_accounts_details_demo';
        const UPPER_LIMIT_SIZE = 90000;
        const onRequest = (context) => {
            const req = context.request;
            const res = context.response;
            const params = req.parameters;

            //重置参数
            let resetParams = (_p,_name) => {
                if (_p[_name]) _p[_name] = _p[_name].split(',');
            }
            resetParams(params,'subsidiary');
            resetParams(params,'account');

            //获取search
            let Search = getSearch(params);

            if (req.method === 'GET') {
                if (params.download) {
                    try {
                        const rtn = downloadExcel(res,params,Search);
                        if (params.asyncDownload === 'T') {
                            res.write(rtn.data);
                        }
                    }catch (e) {
                        log.error({title: 'downloadExcel error: ',details: e});
                        //context.response.write(`<script type='text/javascript'>alert("${e.name}: ${e.message}");</script>`);
                        res.write(`ERROR: ${e.name}.  ${e.message}`);
                    }

                }else {
                    doGet(res,params,Search);
                }
            }
        }



        function doGet(res,params,Search) {
            let form = ui.createForm({title: 'Accounts Detail Report'});
            form.clientScriptModulePath = './CS_account_detail_report.js';

            //画界面
            form = writeForm(params,form);
            //赋值
            if (Search) setFormValue(params,form,Search);

            res.writePage(form);
        }


        //获取所有entity列表，用来在界面作为搜索条件展示
        function getAllEntityList() {
            const str = `select id value,fullname text from entity`;
            return query.runSuiteQL(str).asMappedResults();
        }

        function writeForm(params,form) {
            //1:添加按钮
            form.addButton({id:'custpage_search_info',label: 'Search', functionName: 'searchInfo'});
            form.addButton({id:'custpage_download',label:'Export as excel file',functionName:'downLoad'});

            //2:添加筛选条件字段
            form.addFieldGroup({id: 'custpage_filter',label: 'Criteria'});
            form.addFieldGroup({id: 'custpage_group_page_setting',label: 'Pagination Setting'});
            [
                {id: 'custpage_subsidiary', label: 'Subsidiary', type: 'select', source: 'subsidiary', defaultValue: params.subsidiary,container: 'custpage_filter',isMandatory: true},
                {id: 'custpage_entity', label: 'Name', type: 'select', source: '', defaultValue: params.entityId,container: 'custpage_filter',isMandatory: false},
                {id: 'custpage_start_date', label: 'Date From', type: 'date', defaultValue: params.startDate,container: 'custpage_filter',isMandatory: true, height: 15, width: 50, breakType: ui.FieldBreakType.STARTCOL},
                {id: 'custpage_end_date', label: 'Date To', type: 'date', defaultValue: params.endDate,container: 'custpage_filter',isMandatory: true, height: 15, width: 50},
                {id: 'custpage_account', label: 'Account', type: 'multiselect', source: 'account', defaultValue: params.account,container: 'custpage_filter',isMandatory: true, breakType: ui.FieldBreakType.STARTCOL},

                {id: 'custpage_body_current_page', label: 'Current Page', type: 'integer',displayType: 'inline',isMandatory: true, container: 'custpage_group_page_setting', height: 15, width: 2, layoutType: 'startrow', defaultValue: params.curPage},
                {id: 'custpage_body_total_page', label: 'Total Page', type: 'integer',displayType: 'inline',isMandatory: true, container: 'custpage_group_page_setting', height: 15, width: 2, layoutType: 'endrow', defaultValue: params.totalCnt},
                {id: 'custpage_body_page_count', label: 'Lines Per Page', type: 'integer',displayType: 'inline',isMandatory: true, container: 'custpage_group_page_setting', height: 15, width: 2, layoutType: 'startrow', defaultValue: params.size},
                {id: 'custpage_body_total_count', label: 'Total Count', type: 'integer',displayType: 'inline',isMandatory: true, container: 'custpage_group_page_setting', height: 15, width: 2, layoutType: 'endrow', defaultValue: params.totalPage}
            ].forEach(f => {
                const fObj = form.addField(f);
                if (f.isMandatory) fObj.isMandatory = true;
                if (f.maxLength) fObj.maxLength = f.maxLength;
                if (f.displayType) fObj.updateDisplayType({displayType: f.displayType});
                if (f.breakType) fObj.updateBreakType({breakType: f.breakType});
                if (f.height && f.weight) fObj.updateDisplaySize({height: f.height, width: f.weight});
                if (f.layoutType) fObj.updateLayoutType({layoutType: f.layoutType});
                if (f.id === 'custpage_entity') {
                    fObj.addSelectOption({value: '-99999', text: ''});
                    fObj.addSelectOption({value: '@NONE@', text: '-NONE-'});
                    getAllEntityList().forEach(o => {
                        fObj.addSelectOption(o);
                    })
                }
                if (f.defaultValue) fObj.defaultValue = f.defaultValue;
            })

            //4:子列表
            form.addFieldGroup({id:'custpage_sub_line',label: 'Details'});
            let sl = form.addSublist({id: 'info_list',type: 'LIST', label: 'Details', tab: 'custpage_sub_line'});
            [
                {id: 'sl_subsidiary', label: 'Subsidiary', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_entity', label: 'Name', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_account', label: 'Account', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_type', label: 'Type', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_date', label: 'Date', type: 'date', displayType: '',valueKey: ''},
                {id: 'sl_order_no', label: 'Doc No.', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_memo', label: 'Memo', type: 'textarea', displayType: '',valueKey: ''},
                {id: 'sl_currency', label: 'Currency', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_exchange_rate', label: 'Exchange Rate', type: 'text', displayType: '',valueKey: ''},
                {id: 'sl_foreign_debit', label: 'Amount Debit（Foreign Currency）', type: 'currency', displayType: '',valueKey: ''},
                {id: 'sl_foreign_credit', label: 'Amount Credit（Foreign Currency）', type: 'currency', displayType: '',valueKey: ''},
                {id: 'sl_foreign_balance', label: 'Balance（Foreign Currency）', type: 'currency', displayType: '',valueKey: ''},
                {id: 'sl_base_debit', label: 'Amount Debit（Base Currency）', type: 'currency', displayType: '',valueKey: ''},
                {id: 'sl_base_credit', label: 'Amount Credit（Base Currency）', type: 'currency', displayType: '',valueKey: ''},
                {id: 'sl_base_balance', label: 'Balance（Base Currency）', type: 'currency', displayType: '',valueKey: ''},
            ].forEach(slFieldObj => {
                const fObj = sl.addField(slFieldObj);
                if (slFieldObj.displayType) fObj.updateDisplayType({displayType: slFieldObj.displayType});
            })

            return form;
        }


        function setFormValue(params,form,Search) {
            let sublist =  form.getSublist('info_list');

            let nowPage = params.curPage;
            let pageLine = params.size || 1000;
            if(!nowPage) nowPage = 1;
            if(!pageLine){
                pageLine = 1000;
            }
            const pageSize = Number(pageLine);
            const DataResult = Search.runPaged({pageSize: pageSize});
            //总数量
            params.totalCnt = DataResult.count;//数据条数
            params.totalPage = Number(Math.ceil((params.totalCnt || 0) / pageLine));
            if (params.totalCnt > 0) {
                const currentPage = DataResult.fetch({index: nowPage - 1});
                if(currentPage && currentPage.data && currentPage.data.length > 0) {
                    const data = currentPage.data;
                    const columns = Search.columns;

                    for(let i = 0;i < data.length; i++) {
                        sublist.setSublistValue({id :'sl_subsidiary',line: i,value : data[i].getText({name: 'subsidiarynohierarchy'}) || ' '});
                        sublist.setSublistValue({id :'sl_entity',line: i,value : data[i].getValue(columns[9]) || ' '});
                        sublist.setSublistValue({id :'sl_account',line: i,value : data[i].getText({name: 'account'}) || ' '});
                        sublist.setSublistValue({id :'sl_type',line: i,value : data[i].getText({name: 'type'}) || ' '});
                        sublist.setSublistValue({id :'sl_date',line: i,value : data[i].getValue({name: 'trandate'}) || ' '});
                        sublist.setSublistValue({id :'sl_order_no',line: i,value : data[i].getValue({name: 'tranid'}) || ' '});
                        sublist.setSublistValue({id :'sl_memo',line: i,value : data[i].getValue({name: 'memomain'}) || ' '});
                        sublist.setSublistValue({id :'sl_currency',line: i,value : data[i].getText({name: 'currency'}) || ' '});
                        sublist.setSublistValue({id :'sl_exchange_rate',line: i,value : data[i].getValue({name: 'exchangerate'}) || ' '});
                        data[i].getValue({name: 'debitfxamount'}) && sublist.setSublistValue({id :'sl_foreign_debit',line: i,value : data[i].getValue({name: 'debitfxamount'})});
                        data[i].getValue({name: 'creditfxamount'}) && sublist.setSublistValue({id :'sl_foreign_credit',line: i,value : data[i].getValue({name: 'creditfxamount'})});
                        false && sublist.setSublistValue({id :'sl_foreign_balance',line: i,value : ' '});
                        data[i].getValue({name: 'debitamount'}) && sublist.setSublistValue({id :'sl_base_debit',line: i,value : data[i].getValue({name: 'debitamount'})});
                        data[i].getValue({name: 'creditamount'}) && sublist.setSublistValue({id :'sl_base_credit',line: i,value : data[i].getValue({name: 'creditamount'})});
                        false && sublist.setSublistValue({id :'sl_base_balance',line: i,value : ' '});
                    }
                }
            }


            if (params.curPage > 1) {
                sublist.addButton({
                    id: 'custpage_previous_page',
                    label: 'Previous Page',
                    functionName: 'nextPage(' + (Number(params.curPage) - 1) + ')'
                });
            }
            if (params.curPage < params.totalPage) {
                sublist.addButton({
                    id: 'custpage_next_page',
                    label: 'Next Page',
                    functionName: 'nextPage(' + (Number(params.curPage) + 1) + ')'
                });
            }
            form.getField({id: 'custpage_body_total_count'}).defaultValue = params.totalCnt;
            form.getField({id: 'custpage_body_total_page'}).defaultValue = params.totalPage;


        }


        function getSearch(params,sumType) {
            let Search = search.load({id: searchId});
            log.audit({title: 'getSearch params: ', details: params})
            if (params.isSearch === 'T') {
                setSearchFilters(Search,params,sumType);

                if (sumType === 'group') {
                    const resetCol = [];
                    Search.columns.map(colObj => {
                        if (colObj.label.toUpperCase().indexOf('GROUP') === 0) {
                            const tObj = JSON.parse(JSON.stringify(colObj));
                            tObj.summary = search.Summary.GROUP;
                            resetCol.push(tObj);
                        }
                        else if (colObj.label.toUpperCase().indexOf('SUM') === 0) {
                            const tObj = JSON.parse(JSON.stringify(colObj));
                            tObj.summary = search.Summary.SUM;
                            resetCol.push(tObj);
                        }
                    })
                    Search.columns = resetCol;
                }
                //Search.columns.push(search.createColumn({name: 'formula', label: 'Final Name.', formula: `CASE WHEN NVL({entity},'VIRTUAL_NULL_9999') = 'VIRTUAL_NULL_9999' THEN(CASE WHEN NVL({mainname},'VIRTUAL_MNULL_9999') = 'VIRTUAL_MNULL_9999' THEN '-NONE-' ELSE {mainname} END) ELSE {entity} END`}));
                return Search;
            }
            return '';
        }


        //Excel 文件下载 考虑size 10M大小限制，更改为异步下载 - sl返回xml数据，在客户端生成excel文件
        function downloadExcel(res,params,Search) {
            const allData = getReportData(params,Search);
            allData.startDate = params.startDate;
            allData.endDate = params.endDate;
            allData.fileName = `【${allData.subsidiaryName}】Account Detail Report`;
            log.debug({title: 'allData', details: allData});

            const tem = file.load({id: './accounts_detail_template.xml'});
            const t_render = render.create();
            t_render.templateContent = tem.getContents();
            const cf_obj = createReport(t_render, allData, params);

            //若是异步下载，则直接返回数据
            if (params.asyncDownload === 'T') return {
                fileName: allData.fileName + '.xls',
                data: cf_obj
            };

            if (res) {
                res.writeFile({file: cf_obj});
            }
            else {
                return cf_obj;
            }
        }

        function getReportData(params,Search) {
            //1.获取各科目的期初数据余额
            const d1 = new Date();
            const beginData = getBeginningData(params);
            const d2 = new Date();
            log.debug({title: 'getBeginningData time: ', details: d2 - d1});
            log.audit({title: 'getReportData beginData: ' + Object.keys(beginData.nameGroupSum).length, details: beginData});

            //2.获取主 Search 数据
            const mainData = getMainSearchData(Search);
            const d3 = new Date();
            log.debug({title: 'getMainSearchData time: ', details: d3 - d2});
            log.audit({title: 'getReportData acc: ' + Object.keys(mainData).length, details: mainData});

            //3.数据汇总处理，转为模板适用的数据结构
            return groupData(beginData,mainData);
        }


        function groupData(beginData,mainData) {
            const d1 = new Date();
            const allData = {};
            const tmpObj = {};

            for (const accId in mainData) {
                const tmpNameObj = {};
                mainData[accId].forEach(r => {
                    allData.subsidiaryName = allData.subsidiaryName || r.subsidiaryName;

                    //按照科目先分组
                    tmpObj[accId] = tmpObj[accId] || {
                        accountName: r.accName,
                        foreignBalanceBeginSum: beginData.sum[accId]?.foreignBalanceAmt || '',//Name 期初外币余额
                        baseBalanceBeginSum: beginData.sum[accId]?.baseBalanceAmt || '',//Name 期初本币余额
                        foreignDebitChangeSum: 0,//期末汇总发生额 - 外币
                        foreignCreditChangeSum: 0,//期末汇总发生额 - 外币
                        foreignBalanceChangeSum: 0,
                        baseDebitChangeSum: 0,//期末汇总发生额 - 本币
                        baseCreditChangeSum: 0,//期末汇总发生额 - 本币
                        baseBalanceChangeSum: 0,
                        baseBalanceEndSum: 0,
                        accForeignBalanceEndSum: 0,
                        accBaseBalanceEndSum: 0,
                        perNameData: []
                    };


                    //按照科目 + entity 分组
                    const keyName = r.accId + '_' + r.entity;
                    tmpNameObj[keyName] = tmpNameObj[keyName] || {
                        name: r.entity,
                        nameForeignBalanceBeginSum: beginData.nameGroupSum[accId + '_' + r.entity]?.foreignBalanceAmt || '',
                        nameBaseBalanceBeginSum: beginData.nameGroupSum[accId + '_' + r.entity]?.baseBalanceAmt || '',
                        nameForeignDebitChangeSum: 0,
                        nameForeignCreditChangeSum: 0,
                        nameForeignBalanceChangeSum: 0,
                        nameBaseDebitChangeSum: 0,
                        nameBaseCreditChangeSum: 0,
                        nameBaseBalanceChangeSum: 0,
                        foreignDebitEndSum: 0,
                        foreignCreditEndSum: 0,
                        foreignBalanceEndSum: 0,
                        baseDebitEndSum: 0,
                        baseCreditEndSum: 0,
                        baseBalanceEndSum: 0,
                        perNameAccountData: [],
                    }

                    tmpNameObj[keyName].perNameAccountData.push({
                            name: r.entity,
                            ordType: r.type,
                            tranDate: r.tranDate,
                            ordNo: r.ordNo,
                            memo: r.memo,
                            currency: r.currency,
                            exchangeRate: r.exchangeRate,
                            foreignDebit: r.foreignDebit,
                            foreignCredit: r.foreignCredit,
                            foreignBalance: '',
                            baseDebit: r.baseDebit,
                            baseCredit: r.baseCredit,
                            baseBalance: '',
                        }
                    )

                    //Name 本期发生额汇总行
                    tmpNameObj[keyName].nameForeignDebitChangeSum = accAdd(tmpNameObj[keyName].nameForeignDebitChangeSum, r.foreignDebit || 0);
                    tmpNameObj[keyName].nameForeignCreditChangeSum = accAdd(tmpNameObj[keyName].nameForeignCreditChangeSum, r.foreignCredit || 0);
                    tmpNameObj[keyName].nameBaseDebitChangeSum = accAdd(tmpNameObj[keyName].nameBaseDebitChangeSum, r.baseDebit || 0);
                    tmpNameObj[keyName].nameBaseCreditChangeSum = accAdd(tmpNameObj[keyName].nameBaseCreditChangeSum, r.baseCredit || 0);
                    tmpNameObj[keyName].nameForeignBalanceChangeSum = accJ(tmpNameObj[keyName].nameForeignDebitChangeSum || 0, tmpNameObj[keyName].nameForeignCreditChangeSum || 0);
                    tmpNameObj[keyName].nameBaseBalanceChangeSum = accJ(tmpNameObj[keyName].nameBaseDebitChangeSum || 0, tmpNameObj[keyName].nameBaseCreditChangeSum || 0);

                    //Name 期末汇总行 余额（外币）/余额（本位币）=Name期初汇总行的金额+Name本期发生额汇总行
                    tmpNameObj[keyName].foreignBalanceEndSum = accAdd(tmpNameObj[keyName].nameForeignBalanceBeginSum || 0, tmpNameObj[keyName].nameForeignBalanceChangeSum || 0);
                    tmpNameObj[keyName].baseBalanceEndSum = accAdd(tmpNameObj[keyName].nameBaseBalanceBeginSum || 0, tmpNameObj[keyName].nameBaseBalanceChangeSum || 0);


                    //Acc期末汇总发生额 - 汇总计算
                    tmpObj[accId].foreignDebitChangeSum = accAdd(tmpObj[accId].foreignDebitChangeSum, r.foreignDebit || 0);
                    tmpObj[accId].foreignCreditChangeSum = accAdd(tmpObj[accId].foreignCreditChangeSum, r.foreignCredit || 0);
                    tmpObj[accId].baseDebitChangeSum = accAdd(tmpObj[accId].baseDebitChangeSum, r.baseDebit || 0);
                    tmpObj[accId].baseCreditChangeSum = accAdd(tmpObj[accId].baseCreditChangeSum, r.baseCredit || 0);
                    tmpObj[accId].foreignBalanceChangeSum = accJ(tmpObj[accId].foreignDebitChangeSum, tmpObj[accId].foreignCreditChangeSum || 0);
                    tmpObj[accId].baseBalanceChangeSum = accJ(tmpObj[accId].baseDebitChangeSum, tmpObj[accId].baseCreditChangeSum || 0);

                    //baseBalanceEndSum=期初+期末汇总本期发生额
                    tmpObj[accId].accForeignBalanceEndSum = accAdd(tmpObj[accId].foreignBalanceBeginSum || 0, tmpObj[accId].foreignBalanceChangeSum || 0);
                    tmpObj[accId].accBaseBalanceEndSum = accAdd(tmpObj[accId].baseBalanceBeginSum || 0, tmpObj[accId].baseBalanceChangeSum || 0);
                });

                tmpObj[accId].perNameData = Object.values(tmpNameObj);
            }

            allData.accountInfoData = Object.values(tmpObj);

            const d2 = new Date();
            log.debug({title: 'groupData time: ', details: d2 - d1});
            return allData;
        }


        function getMainSearchData(Search) {
            const mainData = {};
            const myPagedData = Search.runPaged({pageSize: 1000});
            log.audit({title: 'getMainSearchData data len: ', details: myPagedData.count});
            if (myPagedData.count > UPPER_LIMIT_SIZE) throw {name: 'Too Large Data',message: `The upper limit of data export is ${format.format({value: UPPER_LIMIT_SIZE, type: format.Type.FLOAT})}. Please reselect the date period or adjust the relevant query criteria!`}
            myPagedData.pageRanges.forEach(function (pageRange) {
                const myPage = myPagedData.fetch({index: pageRange.index});
                myPage.data.forEach(function (r) {
                    const accId = r.getValue({name: 'account'});
                    mainData[accId] = mainData[accId] || [];
                    mainData[accId].push({
                        subsidiaryName: r.getText({name: 'subsidiarynohierarchy'}),
                        accId: r.getValue({name: 'account'}),
                        accName: r.getText({name: 'account'}),
                        entity: r.getValue(Search.columns[9]),
                        type: r.getText({name: 'type'}),
                        tranDate: r.getValue({name: 'trandate'}),
                        ordNo: r.getValue({name: 'tranid'}),
                        memo: r.getValue({name: 'memomain'}),
                        exchangeRate: r.getValue({name: 'exchangerate'}),
                        currency: r.getText({name: 'currency'}),
                        debit: r.getValue({name: 'debitamount'}),
                        credit: r.getValue({name: 'creditamount'}),
                        // balance: r.getValue({name: 'balance'}),
                        foreignDebit: r.getValue({name: 'debitfxamount'}),
                        foreignCredit: r.getValue({name: 'creditfxamount'}),
                    })
                });
            });

            return mainData;
        }

        //获取各科目的期初数据
        function getBeginningData(params) {
            //按照 acc以及 acc+entity 两个维度返回数据
            const beginData = {
                'sum': {},
                'nameGroupSum': {}
            };
            //获取所选之前之前的期初数据
            const beginningSearch = getSearch(params,'group');
            log.audit({title: 'getBeginningData beginningSearch.columns: ', details: beginningSearch.columns});
            const myPagedData = beginningSearch.runPaged({pageSize: 1000});
            myPagedData.pageRanges.forEach(function (pageRange) {
                const myPage = myPagedData.fetch({index: pageRange.index});
                myPage.data.forEach(function (r) {
                    const name = r.getValue(beginningSearch.columns[1]);
                    const acc = r.getValue({name: 'account', summary: search.Summary.GROUP});
                    const foreignDebitAmt = r.getValue({name: 'debitfxamount', summary: search.Summary.SUM});
                    const foreignCreditAmt = r.getValue({name: 'creditfxamount', summary: search.Summary.SUM});
                    const baseDebitAmt = r.getValue({name: 'debitamount', summary: search.Summary.SUM});
                    const baseCreditAmt = r.getValue({name: 'creditamount', summary: search.Summary.SUM});

                    //acc维度
                    beginData.sum[acc] = beginData.sum[acc] || {
                        acc: acc,
                        accName: r.getText({name: 'account', summary: search.Summary.GROUP}),
                        foreignDebitAmt: 0,
                        foreignCreditAmt: 0,
                        baseDebitAmt: 0,
                        baseCreditAmt: 0,
                        foreignBalanceAmt: accJ(foreignDebitAmt || 0, foreignCreditAmt || 0),//Amount Debit（Foreign Currency）总额-Amount Credit（Foreign Currency）总额得到期初的“余额（外币）”
                        baseBalanceAmt: accJ(foreignDebitAmt || 0, foreignCreditAmt || 0),//Amount Debit总额-Amount Credit总额得到期初的“余额”
                    };
                    beginData.sum[acc].foreignDebitAmt = accAdd(beginData.sum[acc].foreignDebitAmt, foreignDebitAmt || 0);
                    beginData.sum[acc].foreignCreditAmt = accAdd(beginData.sum[acc].foreignCreditAmt, foreignCreditAmt || 0);
                    beginData.sum[acc].baseDebitAmt = accAdd(beginData.sum[acc].baseDebitAmt, baseDebitAmt || 0);
                    beginData.sum[acc].baseCreditAmt = accAdd(beginData.sum[acc].baseCreditAmt, baseCreditAmt || 0);
                    beginData.sum[acc].foreignBalanceAmt = accJ(beginData.sum[acc].foreignDebitAmt, beginData.sum[acc].foreignCreditAmt);
                    beginData.sum[acc].baseBalanceAmt = accJ(beginData.sum[acc].baseDebitAmt, beginData.sum[acc].baseCreditAmt);


                    //默认acc + entity 维度
                    const k = acc + '_' + name;
                    beginData.nameGroupSum[k] = beginData.nameGroupSum[k] || {
                        name: name,
                        acc: acc,
                        foreignDebitAmt: foreignDebitAmt,
                        foreignCreditAmt: foreignCreditAmt,
                        baseDebitAmt: baseDebitAmt,
                        baseCreditAmt: baseCreditAmt,
                        foreignBalanceAmt: accJ(foreignDebitAmt, foreignCreditAmt),//Amount Debit（Foreign Currency）总额-Amount Credit（Foreign Currency）总额得到期初的“余额（外币）”
                        baseBalanceAmt: accJ(baseDebitAmt, baseCreditAmt),//Amount Debit总额-Amount Credit总额得到期初的“余额”

                    }
                });
            });

            return beginData;
        }

        function createReport(render_obj, allData, params) {
            const f_name = allData.fileName + '.xls';
            render_obj.addCustomDataSource({alias: 'allData', format: render.DataSource.OBJECT, data: allData});
            const xmlString = render_obj.renderAsString();
            if (params.asyncDownload === 'T') return xmlString;
            //转码
            const enXml = encode.convert({
                string: xmlString,
                inputEncoding: encode.Encoding.UTF_8,
                outputEncoding: encode.Encoding.BASE_64
            });

            //创建
            const fileObj = file.create({
                name: f_name,
                fileType: file.Type.EXCEL,
                contents: enXml,
                description: f_name,
                isOnline: true
            });

            return fileObj;
        }


        function setSearchFilters(Search,params,sumType) {
            log.audit({title: 'setSearchFilters params: ', details: params});
            const fts = Search.filterExpression;
            if (params.subsidiary) {
                fts.push('AND');
                fts.push(['subsidiary','anyof',params.subsidiary]);
            }
            //期初数据需要查询，在开始日期前，各科目的所剩余额
            if (sumType === 'group') {
                if (params.startDate) {
                    fts.push('AND');
                    fts.push(['trandate','before',params.startDate]);
                }
            }
            else {
                if (params.startDate) {
                    fts.push('AND');
                    fts.push(['trandate','onorafter',params.startDate]);
                }
                if (params.endDate) {
                    fts.push('AND');
                    fts.push(['trandate','onorbefore',params.endDate]);
                }
            }
            if (params.entity) {
                fts.push('AND');
                //若选择 -NONE- ,则条件限制为entity 与 mainline name都为空
                fts.push([`formulatext: CASE WHEN NVL({entity},'VIRTUAL_NULL_9999') = 'VIRTUAL_NULL_9999' THEN(CASE WHEN NVL({mainname},'VIRTUAL_MNULL_9999') = 'VIRTUAL_MNULL_9999' THEN '-NONE-' ELSE {mainname} END) ELSE {entity} END`,'is',params.entity]);
            }
            if (params.account) {
                fts.push('AND');
                fts.push(['account','anyof',params.account]);
            }
            Search.filterExpression = fts;
            log.audit({title: 'setSearchFilters fts ', details: Search.filterExpression});
        }


        function accAdd(arg1, arg2) {
            try{
                return Number(new Big(arg1).plus(new Big(arg2)).toString())
            }catch (e) {
                return NaN;
            }
        }

        function accMult(arg1, arg2) {
            try{
                return Number(new Big(arg1).times(new Big(arg2)).toString())
            }catch (e) {
                return NaN;
            }
        }


        //减法
        function accJ(arg1, arg2) {
            try{
                return Number(new Big(arg1).minus(new Big(arg2)).toString())
            }catch (e) {
                return NaN;
            }
        }


        //除法
        function accDiv(arg1, arg2) {
            try{
                return Number(new Big(arg1).div(new Big(arg2)).toString())
            }catch (e) {
                return NaN;
            }
        }

        return {onRequest}

    });
