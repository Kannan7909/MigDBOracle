define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', "ojs/ojlistdataproviderview",
    "ojs/ojkeyset",'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable", "ojs/ojtrain", "ojs/ojswitch", "ojs/ojradioset", "ojs/ojcheckboxset", "ojs/ojtable",
    "ojs/ojfilmstrip", "ojs/ojmasonrylayout", "ojs/ojmessages"
    ],
    function (oj, ko, $,app, ArrayDataProvider, ListDataProviderView, ojkeyset_1) {
        class AgentComparePairsModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.currDetailPage = ko.observable({ index: 0 });
                self.showCreateComparePair = ko.observable(false);

                self.messages = ko.observableArray([]);
                self.messagesDataprovider = new ArrayDataProvider(self.messages, {
                   keyAttributes: 'id'
                });

                self.token = ko.observable();

                self.selectedStep = ko.observable('stp1');
                self.stepArray = ko.observableArray([
                    { label: 'Configuration', id: 'stp1' },
                    { label: 'Mapping Rules', id: 'stp2' },
                    { label: 'Mapping', id: 'stp3' },
                    { label: 'Preview', id: 'stp4' }
                ]);

                self.validate = (event)=>{
                    let nextStep = event.detail.toStep;
                    let previousStep = event.detail.fromStep;
                    const tracker = document.getElementById('ComparePairValidator');
                    if(tracker == null){
                        return;
                    }
                    var train = document.getElementById('train');
                    if (tracker.valid === 'valid') {
                        previousStep.messageType = 'confirmation';
                        train.updateStep(previousStep.id, previousStep);
                        self.selectedStep(nextStep.id);
                        return;
                    }
                    else {
                        event.preventDefault();
                        previousStep.messageType = 'error';
                        train.updateStep(previousStep.id, previousStep);
                        setTimeout(function () {
                            tracker.showMessages();
                            tracker.focusOn('@firstInvalidShown');
                        }, 0);
                        return;
                    }
                }

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.getVeridataToken = ()=>{
                    return $.ajax({
                        url: self.DepName() + "/getVeridataToken",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if (textStatus === 'timeout' || textStatus === 'error') {
                                console.error("❌ Token request failed:", textStatus, errorThrown);
                            }
                        }
                    });
                }

                self.initToken = () => {
                    if (self.token()) {
                        return Promise.resolve(self.token());
                    }

                    return self.getVeridataToken().then(function (data) {
                        const token = data.token || data;
                        self.token(token); 
                        return token;
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to get token:", err);
                        return Promise.reject(err);
                    });
                };

                self.createComparePair = ()=>{
                    self.showCreateComparePair(true)
                    // self.selectedStep('stp1');
                    self.getGroups();
                }

                self.cancelCreateComparePair = ()=>{
                    self.showCreateComparePair(false)
                    self.getGroups();
                    self.getConnections();
                }

                self.groupId = ko.observable();

                self.currentGrpName = ko.observable()
                self.currentGrpDescription = ko.observable()
                self.currentGrpSrcCnctn = ko.observable()    
                self.currentGrpTrgtCnctn = ko.observable() 

                self.groupArray = ko.observableArray()
                self.groupProviderArray = ko.observableArray()
                self.getGroups = () => {
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchGroups = (token, retry = false) => {
                            // console.log(token);                        
                            return $.ajax({
                                url: self.DepName() + "/getVeridataGroups",
                                type: 'POST',
                                data: JSON.stringify({ token: token }),
                                contentType: 'application/json',
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then(function (groups) {
                                const formattedGroups = groups.map(grp => ({
                                    label: grp.name,
                                    value: grp.id
                                }));

                                const mappedGroups = groups.map(grp => {
                                    const d = new Date(grp.createdOn);
                                    const formatted =
                                        d.getDate().toString().padStart(2, '0') + '-' +
                                        (d.getMonth() + 1).toString().padStart(2, '0') + '-' +
                                        d.getFullYear() + ' ' +
                                        d.getHours().toString().padStart(2, '0') + ':' +
                                        d.getMinutes().toString().padStart(2, '0') + ':' +
                                        d.getSeconds().toString().padStart(2, '0');

                                    return { ...grp, createdOnFormatted: formatted};
                                });

                                if (mappedGroups.length > 0 && mappedGroups[0].id) {
                                    self.groupId(mappedGroups[0].id);
                                    self.getGroupDetails();
                                }
                                self.groupProviderArray(mappedGroups);
                                self.groupArray(formattedGroups);

                                if (popup) popup.close();
                            })
                            .catch(function (err) {
                                if (err.status === 401 && !retry) {
                                    self.token(null);
                                    return self.initToken()
                                        .then(newToken => fetchGroups(newToken, true))
                                        .catch(tokenErr => {
                                            console.error("❌ Failed to refresh token:", tokenErr);
                                        });
                                } else {
                                    console.error("❌ Request failed permanently:", err);
                                }
                                if (popup) popup.close();
                            });
                        };
                        self.initToken()
                            .then(token => fetchGroups(token))
                            .catch(err => {
                                console.error("❌ Failed to initialize token:", err);
                            });
                    })
                    
                };
                self.groupDp = new ArrayDataProvider(self.groupArray, { keyAttributes: 'value' });
                self.groupProvider = new ArrayDataProvider(self.groupProviderArray, { keyAttributes: 'value' });

                self.connections = ko.observableArray([]);
                self.connectionDP = new ArrayDataProvider(self.connections, { keyAttributes: 'value' });

                self.getConnections = ()=>{
                    const fetchConnections = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataConnections",
                            type: 'POST',
                            data: JSON.stringify({ token: token }),
                            contentType: 'application/json', 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (connections) {
                            const formattedConnections = connections.map(conn => {
                                return {
                                    label: conn.name,
                                    value: conn.id
                                };
                            });     
                            // console.log(formattedConnections);                                                               
                            self.connections(formattedConnections)
                        })
                        .catch(function (err) {
                            console.error("❌ Error in flow:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchConnections(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                        });
                    }
                    self.initToken()
                        .then(token => fetchConnections(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                }

                self.masterClick = (index, id) => {
                    self.currDetailPage({ index: index });  
                    self.groupId(id)
                    self.getGroupDetails()
                };

                self.comparePairArray = ko.observableArray()
                self.comparePairProvider = new ArrayDataProvider(self.comparePairArray, { keyAttributes: 'id' });
                
                self.getGroupDetails = () => { 
                    const groupId = self.groupId(); 
                    if (!groupId) {
                        return;
                    }          
                    
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const fetchGroupDetails = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataGroupDetails",
                            type: 'POST',
                            data: JSON.stringify({ 
                                token: token, 
                                group_id: groupId 
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (group) {   
                            self.sourceConnectionId(group.sourceConnection.id)
                            self.targetConnectionId(group.targetConnection.id) 
                            self.getSchemas(group.sourceConnection.id, group.targetConnection.id)  

                            self.currentGrpName(group.name)
                            self.currentGrpDescription(group.description)
                            self.currentGrpSrcCnctn(group.sourceConnection.id)    
                            self.currentGrpTrgtCnctn(group.targetConnection.id) 

                            self.comparePairArray(group.comparePairs || [])
                            // console.log(self.comparePairArray());                            
                            if (popup) popup.close();              
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchGroupDetails(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                            if (popup) popup.close();              
                        });
                    };
                    self.initToken()
                        .then(token => fetchGroupDetails(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                };

                self.refreshComparePair = ()=>{
                    self.getGroupDetails();
                }

                self.deleteComparePairId = ko.observable();
                self.deleteComparePair = (id)=>{
                    self.deleteComparePairId(id)    
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.open();
                }

                self.cancelDeleteConfirmation = ()=>{
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.close();
                }

                self.removeComparePair = ()=>{
                    self.cancelDeleteConfirmation();
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const deleteComparePair1 = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/deleteVeridataComparePair",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: self.deleteComparePairId(),
                                token: token
                            })
                        })
                        .then(function (data) {
                            let popup = document.getElementById('popup2');
                            if (popup) popup.close();
                            self.messages.push({
                                severity: "error",
                                summary: "Compare Pair deleted Successfully",
                                autoTimeout: 6000
                            });
                            self.getGroupDetails();
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to delete Compare pair:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => deleteComparePair1(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                        });
                    }
                    self.initToken()
                        .then(token => deleteComparePair1(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                }

                self.comparePairName = ko.observable();
                self.comparePairDescription = ko.observable('');
                self.profileId = ko.observable(1);

                self.srcTableName = ko.observable();
                self.srcSchema = ko.observable();
                self.srcCatalog = ko.observable();

                self.mappingRule = ko.observable(true)
                self.patternType = ko.observable("exactName")
                self.sourcePattern = ko.observable("like")
                self.targetPattern = ko.observable("like")
                self.includes = ko.observable(["includePartition", "includeViews"])
                self.mapType = ko.observable("all")

                self.srcFilePattern = ko.observable();
                self.srcPartition = ko.observable();
                self.srcRowPartitionName = ko.observable();
                self.srcWhereClause = ko.observable();

                self.tgtTableName = ko.observable();
                self.tgtSchema = ko.observable();
                self.tgtCatalog = ko.observable();
                self.tgtFilePattern = ko.observable();
                self.tgtPartition = ko.observable();
                self.tgtRowPartitionName = ko.observable();
                self.tgtWhereClause = ko.observable();

                self.sourceConnectionId = ko.observable();
                self.targetConnectionId = ko.observable();
                
                self.comparePairs = ko.observableArray([]);

                self.addComparePair = () => {
                    const valid = self._checkValidationGroup();
                    if (!valid) return console.error("❌ Validation failed");

                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const postComparePair = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/addVeridataComparePair",
                            type: "POST",
                            data: JSON.stringify({
                                groupId: self.groupId(),
                                comparePairs: self.comparePairs(),
                                token: token,
                            }),
                            contentType: "application/json",
                            dataType: "json",
                            timeout: sessionStorage.getItem("timeInetrval")
                        })

                        .then(response => {
                            if (response.details && response.details[0] && response.details[0].errCode) {
                                self.messages.push({
                                    severity: "error",
                                    summary: response.message || "Failed to create Compare Pair",
                                    autoTimeout: 6000
                                });
                            } 
                            else {
                                self.messages.push({
                                    severity: "success",
                                    summary: response.message || "Compare Pair created Successfully",
                                    autoTimeout: 6000
                                });
                            }
                            setTimeout(()=>{
                                if (popup) popup.close();
                            }, 2000)
                            self.cancelCreateComparePair()
                        })

                        .catch(err => {
                            console.error("❌ Failed to create Compare Pair:", err);

                            if (err.status === 401 && !retry) {
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => postComparePair(newToken, true));
                            }

                            if (popup) popup.close();
                        });
                    };

                    self.initToken()
                        .then(token => postComparePair(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                            if (popup) popup.close();
                        });
                };



                self._checkValidationGroup = () => {
                    const ComparePairValidator = document.getElementById('ComparePairValidator');
                    if (ComparePairValidator.valid === 'valid') {
                        return true;
                    }
                    else {
                        ComparePairValidator.showMessages();
                        ComparePairValidator.focusOn('@firstInvalidShown');
                        return false;
                    }
                }

                self.sourceSchemas = ko.observableArray();
                self.targetSchemas = ko.observableArray();
                self.getSchemas = (sourceConnectionId, targetConnectionId) =>{
                    const fetchConnectionSchemas = (connectionId, type, token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataSchemas",
                            type: 'POST',
                            data: JSON.stringify({ 
                                token: token, 
                                connection_id: connectionId
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (schemas) { 
                            if (type === "source") {
                                const formattedSchemas = schemas.map(schema => ({
                                    label: schema.name,
                                    value: schema.name
                                }));
                                self.sourceSchemas(formattedSchemas)
                            } else if (type === "target") {
                                const formattedSchemas = schemas.map(schema => ({
                                    label: schema.name,
                                    value: schema.name
                                }));
                                self.targetSchemas(formattedSchemas)
                            }                         
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchConnectionSchemas(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                        });
                    };
                    self.initToken()
                        .then(token => {
                            return Promise.all([
                                fetchConnectionSchemas(sourceConnectionId, "source", token),
                                fetchConnectionSchemas(targetConnectionId, "target", token)
                            ]);
                        })
                        .then(() => {
                            console.log();
                        })
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });                 
                }

                self.sourceSchemaDp = new ArrayDataProvider(self.sourceSchemas, {
                    keyAttributes: 'value'
                });

                self.targetSchemaDp = new ArrayDataProvider(self.targetSchemas, {
                    keyAttributes: 'value'
                });


                self.sourceCatalogs = ko.observableArray()
                self.targetCatalogs = ko.observableArray()
                self.sourceCatalogsDp = new ArrayDataProvider(self.sourceCatalogs, {
                    keyAttributes: 'value'
                });
                self.targetCatalogsDp = new ArrayDataProvider(self.targetCatalogs, {
                    keyAttributes: 'value'
                });

                self.handleSourceSchemaChange = (event) => {
                    const schema = event.detail.value;
                    if (schema) {
                        self.getCatalogs(self.sourceConnectionId(), "source", schema);
                        self.getTables(self.sourceConnectionId(), "source", schema);
                    }
                };
                self.handleTargetSchemaChange = (event) => {
                    const schema = event.detail.value;
                    if (schema) {
                        self.getCatalogs(self.targetConnectionId(), "target", schema);
                        self.getTables(self.targetConnectionId(), "target", schema);
                    }
                };

                self.getCatalogs = (connectionId, type, schema_name) =>{
                    const fetchConnectionCatalogs = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataCatalog",
                            type: 'POST',
                            data: JSON.stringify({ 
                                token: token, 
                                connection_id: connectionId,
                                schema_name: schema_name
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (catalogs) { 
                            const formatted = catalogs.map(catalog => ({
                                label: catalog.name,
                                value: catalog.name
                            }));
                            if (type === "source") {
                                self.sourceCatalogs(formatted);
                            } else {
                                self.targetCatalogs(formatted);
                            }                 
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchConnectionCatalogs(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                        });
                    };
                    self.initToken()
                    .then(token => fetchConnectionCatalogs(token))
                    .catch(err => {
                        console.error("❌ Failed to initialize token:", err);
                    });                 
                }

                self.sourceTables = ko.observableArray()
                self.targetTables = ko.observableArray()
                
                self.targetTableDp = new ArrayDataProvider(self.targetTables, {
                    keyAttributes: 'value'
                });
                self.getTables = (connectionId, type, schema_name) =>{
                    const fetchConnectionTables = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataTables",
                            type: 'POST',
                            data: JSON.stringify({ 
                                token: token, 
                                connection_id: connectionId,
                                schema_name: schema_name
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (tables) { 
                            const filteredTables = tables.filter(table => table.view === false);
                            const formatted = filteredTables.map(tbl => ({
                                label: tbl.name,
                                value: tbl.name
                            }));

                            if (type === "source") self.sourceTables(formatted);
                            else self.targetTables(formatted);
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchConnectionTables(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                        });
                    };
                    self.initToken()
                    .then(token => fetchConnectionTables(token))
                    .catch(err => {
                        console.error("❌ Failed to initialize token:", err);
                    });                 
                }

                self.filter = ko.observable('');
                self.tablesArray = ko.observableArray();
                self.tableSelectedItems = ko.observable({
                    row: new ojkeyset_1.KeySetImpl(),
                    column: new ojkeyset_1.KeySetImpl()
                });
                self.selectedSelectionMode = ko.observable({
                    row: 'multiple',
                    column: 'none'
                });
                self.tableProviderDp = ko.computed(function () {
                    let filterCriterion = null;
                    if (self.filter() && self.filter() != '') {
                        filterCriterion = ojdataprovider_1.FilterFactory.getFilter({
                            filterDef: { text: self.filter() }
                        });
                    }
                    const combined = [];
                    const src = self.sourceTables() || [];
                    const tgt = self.targetTables() || [];
                    const maxLength = Math.max(src.length, tgt.length);
                    for (let i = 0; i < maxLength; i++) {
                        combined.push({
                            id: i + 1,
                            source: src[i] ? src[i].value : '',
                            target: tgt[i] ? tgt[i].value : '',
                            partition: src[i]?.partition || tgt[i]?.partition || ''
                        });
                    }                  
                    const arrayDataProvider = new ArrayDataProvider(combined, { keyAttributes: 'id' });
                    return new ListDataProviderView(arrayDataProvider, {
                        filterCriterion: filterCriterion
                    });
                }, self);
                self.handleValueChanged = () => {
                    self.filter(document.getElementById('filter').rawValue);
                };

                self.tableColumnArray = [
                    { headerText: 'Source', renderer: this.highlightingCellRenderer, id: 'source' },
                    { headerText: 'Target', renderer: this.highlightingCellRenderer, id: 'target' },
                    { headerText: 'Automatic Row Partition', renderer: this.highlightingCellRenderer, id: 'partition'},
                ];

                self.selectionInfo = ko.observable('');
                self.selectedChangedListener = async (event) => {
                    let selectionText = '';
                    const rowSelection = event.detail.value.row;

                    if (rowSelection.isAddAll()) {                                            
                        const iterator = event.detail.value.row.deletedValues();
                        iterator.forEach(function (key) {
                            selectionText = selectionText.length === 0 ? `${key}` : `${selectionText}, ${key}`;
                        });
                        if (iterator.size > 0) {
                            selectionText = ' except ' + selectionText;
                        }
                        selectionText = 'All rows are selected' + selectionText;
                    }
                    else {
                        const row = event.detail.value.row;
                        const column = event.detail.value.column;
                        if (row.values().size > 0) {
                            row.values().forEach(function (key) {
                                selectionText += selectionText.length === 0 ? key : ', ' + key;
                            });
                            selectionText = 'Row Keys: ' + selectionText;
                        }
                        if (column.values().size > 0) {
                            column.values().forEach(function (key) {
                                selectionText += selectionText.length === 0 ? key : ', ' + key;
                            });
                            selectionText = 'Column Keys: ' + selectionText;
                        }
                    }
                    self.selectionInfo(selectionText);
                };

                self.getSelectedSourceTarget = async () => {
                    let selected = self.tableSelectedItems().row; 

                    if (selected.isAddAll()) {
                        const dp = self.tableProviderDp();

                        const allRows = [];
                        const asyncIterator = dp.fetchFirst({ size: -1 })[Symbol.asyncIterator]();
                        let result = await asyncIterator.next();

                        while (!result.done) {
                            result.value.data.forEach(item => allRows.push(item));
                            result = await asyncIterator.next();
                        }

                        const deleted = selected.deletedValues();
                        const selectedRows = allRows.filter(r => !deleted.has(r.key));

                        // Map only needed values
                        return selectedRows.map(row => ({
                            source: row.source,
                            target: row.target,
                            partition: row.partition
                        }));
                    }

                    const keys = Array.from(selected.values());
                    if (keys.length === 0) {
                        // console.log("No rows selected");
                        return null;
                    }

                    let selectedRows = [];

                    let fetchPromises = keys.map(key => {
                        return self.tableProviderDp()
                            .fetchByKeys({ keys: new Set([key]) })
                            .then(result => {
                                result.results.forEach((value, key) => {
                                    let row = value.data;
                                    selectedRows.push({
                                        source: row.source,
                                        target: row.target,
                                        partition: row.partition
                                    });
                                });
                            });
                    });
                    await Promise.all(fetchPromises);

                    return selectedRows;
                };

                self.srcPartitionName = ko.observable('')
                self.srcWhereClause = ko.observable('')
                self.tgtPartitionName = ko.observable('')
                self.tgtWhereClause = ko.observable('')

                self.getPreview =  async ()=>{
                    let rows = await self.getSelectedSourceTarget();
                    if (!rows || rows.length === 0) {
                        // console.log("No selected rows");
                        return 0;
                    }

                    let srcFilePattern = "";
                    let tgtFilePattern = "";

                    if (self.sourcePattern() === "like" && self.srcFilePattern()) {
                        srcFilePattern = `${self.srcFilePattern()}%`;
                    } 
                    else if (self.sourcePattern() === "notLike" && self.srcFilePattern()) {
                        srcFilePattern = `NOT ${self.srcFilePattern()}`;
                    }

                    if (self.targetPattern() === "like" && self.tgtFilePattern()) {
                        tgtFilePattern = `${self.tgtFilePattern()}%`;
                    } 
                    else if (self.targetPattern() === "notLike" && self.tgtFilePattern()) {
                        tgtFilePattern = `NOT ${self.tgtFilePattern()}`;
                    }

                    let comparePairs = rows.map(row => {
                        const tablePartition = row.partition 
                            ? { name: row.partition }
                            : {};

                        const srcRowPartitions = self.srcPartitionName() 
                            ? [{
                                name: self.srcPartitionName(),
                                whereClause: self.srcWhereClause() || "",
                                type: "S",
                                runTime: true
                            }]
                            : [];

                        const tgtRowPartitions = self.tgtPartitionName() 
                            ? [{
                                name: self.tgtPartitionName(),
                                whereClause: self.tgtWhereClause() || "",
                                type: "S",
                                runTime: true
                            }]
                            : [];


                        return {
                            name: `${row.source}=${row.target}`,
                            description: self.comparePairDescription(),
                            profileId: 1,

                            srcTable: {
                                name: row.source,
                                schema: self.srcSchema(),
                                catalog: self.srcCatalog(),
                                filePattern: srcFilePattern || "",
                                tablePartition: tablePartition
                            },
                            tgtTable: {
                                name: row.target,
                                schema: self.tgtSchema(),
                                catalog: self.tgtCatalog(),
                                filePattern: tgtFilePattern || "",
                                tablePartition: tablePartition
                            },
                            srcRowPartitions: srcRowPartitions,
                            tgtRowPartitions: tgtRowPartitions,
                            enabled: true
                        };
                    });                    
                    self.comparePairs(comparePairs)
                    self.buildPreviewTable(); 

                    return comparePairs.length;
                }
                
                self.comparePairsDataProvider = ko.observable();
                
                self.buildPreviewTable = () => {
                    let flatData = self.comparePairs().map((cp, index) => {
                        let partition = "";
                        if (cp.srcTable.tablePartition && cp.srcTable.tablePartition.name) {
                            partition = cp.srcTable.tablePartition.name;
                        }
                        return {
                            id: index, 
                            name: cp.name,
                            description: cp.description,

                            srcTable: cp.srcTable.name,
                            tgtTable: cp.tgtTable.name,

                            srcSchema: cp.srcTable.schema,
                            tgtSchema: cp.tgtTable.schema,

                            srcCatalog: cp.srcTable.catalog,
                            tgtCatalog: cp.tgtTable.catalog,

                            srcPattern: cp.srcTable.filePattern || "",
                            tgtPattern: cp.tgtTable.filePattern || "",

                            partition: partition
                        };
                    });

                    self.comparePairsDataProvider(
                        new oj.ArrayDataProvider(flatData, { keyAttributes: "id" })
                    );
                };


                self.tableSelectError = ko.observable('')
                self.nextStep = async () => {
                    const train = document.getElementById('train');
                    const next = train.getNextSelectableStep();
                    const tracker = document.getElementById('ComparePairValidator');
                    if (tracker && tracker.valid !== 'valid') {
                        tracker.showMessages();
                        tracker.focusOn('@firstInvalidShown');
                        const currentStep = train.getStep(self.selectedStep());
                        currentStep.messageType = 'error';
                        train.updateStep(currentStep.id, currentStep);
                        return;
                    }              
                    if(next==="stp4"){
                        const rows = await self.getPreview();    
                        if (rows === 0) {
                            const currentStep = train.getStep(self.selectedStep());
                            currentStep.messageType = 'error';
                            train.updateStep(currentStep.id, currentStep);

                            self.tableSelectError("Please select at least one row")

                            setTimeout(()=>{
                                self.tableSelectError("")
                            }, 5000)                            
                            return;
                        }
                    }
                    if (next != null) {
                        self.selectedStep(next);
                    }
                };
                self.previousStep = () => {
                    const train = document.getElementById('train');
                    const prev = train.getPreviousSelectableStep();
                    if (prev != null) {
                        self.selectedStep(prev);
                    }
                };


                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();   
                        self.getConnections(); 
                        self.getGroups();
                    }
                };
            }
            getDetailItemInitialDisplay(index) {
                return index < 3 ? '' : 'none';
            }
            getMasterItemInitialDisplay(index) {
                return index < 3 ? '' : 'none';
            }
            getMasterItemLabelId(index) {
                return 'masterLabel' + index;
            }
            isMasterItemSelected(index) {
                return this.currDetailPage().index === index;
            }
            getMasterItemLabelledBy(index) {
                let labelledBy = this.getMasterItemLabelId(index);
                if (this.isMasterItemSelected(index)) {
                    labelledBy += ' masterItemSelectedLabel';
                }
                return labelledBy;
            }
        }
        return AgentComparePairsModel;
    }
);
